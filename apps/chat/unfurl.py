"""
Link previews: the title, description, picture and site name of a web page,
read from its <head> (Open Graph and Twitter tags, then <title>).

The server fetches pages that people paste, so it must not become a way into
private networks:
- only http and https, on the usual ports;
- the host name is resolved once and every address must be public; the
  connection then goes to that checked address (so a second DNS answer
  can't point it somewhere else), with the certificate still checked
  against the host name;
- each redirect is checked the same way, at most three;
- a short time limit and a size limit, and only HTML is read.
"""
import http.client
import ipaddress
import socket
import ssl
import time
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as LookupTimeout
from html import unescape
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

TIMEOUT = 4  # seconds, per connection step
TOTAL_TIME = 8  # seconds for the whole fetch, redirects included
DNS_TIME = 3  # seconds to look up a host name
# Name lookups can't be given a timeout directly, so they run here and the
# fetch stops waiting after DNS_TIME.
_lookups = ThreadPoolExecutor(max_workers=4, thread_name_prefix='link-preview-dns')
MAX_BYTES = 512 * 1024
MAX_REDIRECTS = 3
ALLOWED_PORTS = {80, 443, 8080, 8443}
USER_AGENT = 'RemoTeamLinkPreview/1.0 (+link previews in team chat)'


class Blocked(Exception):
    """The address can't be previewed (private, unsupported or unreachable)."""


def public_addresses(host, port):
    """Every address the host resolves to, if all of them are public."""
    if not host or host.lower() in ('localhost',) or host.lower().endswith(('.localhost', '.local', '.internal')):
        raise Blocked('local host')
    try:
        infos = _lookups.submit(socket.getaddrinfo, host, port, type=socket.SOCK_STREAM).result(timeout=DNS_TIME)
    except LookupTimeout as exc:
        raise Blocked('slow name lookup') from exc
    except (OSError, UnicodeError) as exc:
        raise Blocked('no such host') from exc
    addresses = []
    for family, _, _, _, sockaddr in infos:
        ip = ipaddress.ip_address(sockaddr[0])
        if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
            ip = ip.ipv4_mapped
        if not ip.is_global or ip.is_multicast:
            raise Blocked('private address')
        addresses.append((family, str(ip)))
    if not addresses:
        raise Blocked('no address')
    return addresses


def check_url(url):
    """Split a URL we may fetch into its parts, or refuse it."""
    if not url or len(url) > 1000:
        raise Blocked('bad url')
    parts = urlsplit(url)
    if parts.scheme not in ('http', 'https') or not parts.hostname:
        raise Blocked('bad url')
    if parts.username or parts.password:
        raise Blocked('credentials in url')
    try:
        host = parts.hostname.encode('idna').decode('ascii')
        port = parts.port or (443 if parts.scheme == 'https' else 80)
    except (UnicodeError, ValueError) as exc:
        raise Blocked('bad url') from exc
    if port not in ALLOWED_PORTS:
        raise Blocked('port')
    path = parts.path or '/'
    if parts.query:
        path = f'{path}?{parts.query}'
    if any(c in path for c in '\r\n '):
        raise Blocked('bad url')
    return parts.scheme, host, port, path


def open_page(url):
    """GET a page through checked addresses; returns (final_url, content_type, body bytes)."""
    deadline = time.monotonic() + TOTAL_TIME
    for _ in range(MAX_REDIRECTS + 1):
        if time.monotonic() > deadline:
            raise Blocked('too slow')
        scheme, host, port, path = check_url(url)
        family, ip = public_addresses(host, port)[0]
        sock = socket.socket(family, socket.SOCK_STREAM)
        sock.settimeout(TIMEOUT)
        try:
            sock.connect((ip, port))
            if scheme == 'https':
                sock = ssl.create_default_context().wrap_socket(sock, server_hostname=host)
            conn = http.client.HTTPConnection(host, port, timeout=TIMEOUT)
            conn.sock = sock  # already connected to the checked address
            conn.putrequest('GET', path, skip_host=True)  # Accept-Encoding: identity (no compression)
            conn.putheader('Host', host if port in (80, 443) else f'{host}:{port}')
            conn.putheader('User-Agent', USER_AGENT)
            conn.putheader('Accept', 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1')
            conn.putheader('Accept-Language', 'en')
            conn.putheader('Connection', 'close')
            conn.endheaders()
            resp = conn.getresponse()
            if resp.status in (301, 302, 303, 307, 308):
                location = resp.getheader('Location')
                if not location:
                    raise Blocked('redirect without location')
                url = urljoin(url, location)
                continue
            if resp.status != 200:
                raise Blocked(f'status {resp.status}')
            ctype = (resp.getheader('Content-Type') or '').lower()
            if 'html' not in ctype:
                raise Blocked('not html')
            return url, ctype, read_head(resp, deadline)
        except (OSError, http.client.HTTPException, ssl.SSLError) as exc:
            raise Blocked('unreachable') from exc
        finally:
            try:
                sock.close()
            except OSError:
                pass
    raise Blocked('too many redirects')


def read_head(resp, deadline):
    """The start of the page, up to where its <head> ends: within the size
    and time limits, so a slow or endless page can't hold the server up."""
    body = b''
    while len(body) < MAX_BYTES and time.monotonic() < deadline:
        chunk = resp.read1(min(16384, MAX_BYTES - len(body)))
        if not chunk:
            break
        body += chunk
        tail = body[-len(chunk) - 8:].lower()
        if b'</head' in tail or b'<body' in tail:
            break
    return body


class HeadReader(HTMLParser):
    """Collects <meta> tags and the <title> until the <head> ends."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.meta = {}
        self.title = ''
        self._in_title = False
        self.done = False

    def handle_starttag(self, tag, attrs):
        if self.done:
            return
        a = {k.lower(): (v or '') for k, v in attrs}
        if tag == 'meta':
            key = (a.get('property') or a.get('name') or '').strip().lower()
            if key and 'content' in a and key not in self.meta:
                self.meta[key] = a['content']
        elif tag == 'title':
            self._in_title = True
        elif tag == 'body':
            self.done = True

    def handle_endtag(self, tag):
        if tag == 'title':
            self._in_title = False
        elif tag == 'head':
            self.done = True

    def handle_data(self, data):
        if self._in_title and not self.done and len(self.title) < 400:
            self.title += data


def clean(text, limit):
    text = ' '.join(unescape(text or '').split())
    return text if len(text) <= limit else text[:limit - 1].rstrip() + '…'


def decode(body, ctype):
    charset = 'utf-8'
    if 'charset=' in ctype:
        charset = ctype.split('charset=')[-1].split(';')[0].strip().strip('"\'') or 'utf-8'
    try:
        return body.decode(charset, errors='replace')
    except LookupError:
        return body.decode('utf-8', errors='replace')


def read_preview(url):
    """The preview of a page, as a dict; raises Blocked when there's none."""
    final_url, ctype, body = open_page(url)
    reader = HeadReader()
    try:
        reader.feed(decode(body, ctype))
    except Exception:  # broken HTML still gives what was read so far
        pass
    m = reader.meta
    title = clean(m.get('og:title') or m.get('twitter:title') or reader.title, 200)
    description = clean(m.get('og:description') or m.get('twitter:description') or m.get('description'), 300)
    image = (m.get('og:image:secure_url') or m.get('og:image') or m.get('twitter:image') or '').strip()
    image = urljoin(final_url, image) if image else ''
    if not image.startswith('https://') or len(image) > 1000:
        image = ''  # pages are shown over https; plain-http pictures would be blocked anyway
    site = clean(m.get('og:site_name'), 80) or (urlsplit(final_url).hostname or '').removeprefix('www.')
    if not title and not description:
        raise Blocked('nothing to show')
    return {'title': title, 'description': description, 'image': image, 'site_name': site}
