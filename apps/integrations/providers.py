"""What each connected app needs, how it is checked, and how it is sent events.

- Slack: an Incoming Webhook URL (hooks.slack.com). Team events are posted
  to that channel.
- Webhook: any HTTPS address. Events are POSTed as JSON, signed with
  HMAC-SHA256 when a secret is set (header X-RemoTeam-Signature).
- Email: a list of addresses. Events are mailed through the site's mail
  server (EMAIL_* settings).
- GitHub: a personal access token and a repository ("owner/name"). The
  token is checked against the GitHub API and the repo's numbers are shown.
- Notion: an internal integration secret, checked against the Notion API.
- Google Drive: a shared folder link the whole team can open. (Signing in
  to Drive itself needs Google OAuth credentials on the server.)

Secrets are never sent back to the browser; see serializers.py.
"""
import hashlib
import hmac
import ipaddress
import json
import re
import socket
from urllib.parse import urlparse

import requests
from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

TIMEOUT = 6
USER_AGENT = 'RemoTeam-Integrations/1.0'

# Events a workspace can send to Slack, a webhook or email.
EVENTS = {
    'task_created': 'A task is created',
    'task_assigned': 'A task is given to someone',
    'task_done': 'A task is finished',
    'time_off_requested': 'Someone asks for time off',
    'time_off_decided': 'Time off is approved or declined',
    'member_joined': 'Someone joins the workspace',
}
EVENT_TYPES = ('slack', 'webhook', 'email')
SECRET_FIELDS = {'slack': ('webhook_url',), 'webhook': ('secret',), 'github': ('token',), 'notion': ('token',)}


class IntegrationError(Exception):
    """A problem worth showing the person as-is."""


# ── safety ─────────────────────────────────────────────────────────────

def _check_public_https(url, label='address'):
    """Only https, and never an address inside our own network (so a
    connected app can't be used to reach private services)."""
    parsed = urlparse(url or '')
    if parsed.scheme != 'https' or not parsed.hostname:
        raise IntegrationError(f'The {label} must start with https://')
    try:
        infos = socket.getaddrinfo(parsed.hostname, parsed.port or 443, proto=socket.IPPROTO_TCP)
    except socket.gaierror:
        raise IntegrationError(f"Couldn't find {parsed.hostname}. Check the {label}.")
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast or ip.is_unspecified:
            raise IntegrationError(f'The {label} points inside a private network, which is not allowed.')
    return url


def _http_error(provider, resp):
    if resp.status_code in (401, 403):
        return IntegrationError(f'{provider} turned the token down. Check it is correct and still valid.')
    if resp.status_code == 404:
        return IntegrationError(f"{provider} couldn't find that. Check the name and that the token can see it.")
    return IntegrationError(f'{provider} answered with an error ({resp.status_code}).')


def _request(method, url, provider, **kwargs):
    headers = {'User-Agent': USER_AGENT, **kwargs.pop('headers', {})}
    try:
        resp = requests.request(method, url, headers=headers, timeout=TIMEOUT, allow_redirects=False, **kwargs)
    except requests.Timeout:
        raise IntegrationError(f"{provider} didn't answer in time. Try again in a moment.")
    except requests.RequestException:
        raise IntegrationError(f"Couldn't reach {provider}. Check the address and your connection.")
    if resp.status_code >= 300:
        raise _http_error(provider, resp)
    return resp


# ── config checks (on connect / edit) ──────────────────────────────────

def _events(config):
    chosen = config.get('events')
    if chosen is None:
        return list(EVENTS)
    if not isinstance(chosen, list) or any(e not in EVENTS for e in chosen):
        raise IntegrationError('Pick events from the list.')
    return chosen


def clean_config(kind, config):
    config = dict(config or {})
    if kind == 'slack':
        url = (config.get('webhook_url') or '').strip()
        if not re.match(r'^https://hooks\.slack\.com/services/[A-Za-z0-9/_-]+$', url):
            raise IntegrationError('Paste the Slack Incoming Webhook URL. It starts with https://hooks.slack.com/services/')
        return {'webhook_url': url, 'channel_label': (config.get('channel_label') or '').strip()[:80], 'events': _events(config)}
    if kind == 'webhook':
        url = (config.get('url') or '').strip()
        _check_public_https(url, 'webhook address')
        return {'url': url, 'secret': (config.get('secret') or '').strip()[:200], 'events': _events(config)}
    if kind == 'email':
        raw = config.get('recipients') or ''
        items = raw if isinstance(raw, list) else re.split(r'[,\s;]+', raw)
        recipients = sorted({r.strip().lower() for r in items if r and r.strip()})
        if not recipients:
            raise IntegrationError('Add at least one email address.')
        bad = [r for r in recipients if not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', r)]
        if bad:
            raise IntegrationError(f'This is not an email address: {bad[0]}')
        if len(recipients) > 20:
            raise IntegrationError('Up to 20 addresses.')
        return {'recipients': recipients, 'events': _events(config)}
    if kind == 'github':
        token = (config.get('token') or '').strip()
        repo = (config.get('repo') or '').strip().strip('/')
        repo = re.sub(r'^https://github\.com/', '', repo)
        if not token:
            raise IntegrationError('Paste a GitHub personal access token.')
        if not re.match(r'^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$', repo):
            raise IntegrationError('Write the repository as owner/name, e.g. octo-org/website.')
        return {'token': token, 'repo': repo}
    if kind == 'notion':
        token = (config.get('token') or '').strip()
        if not token:
            raise IntegrationError('Paste the Notion internal integration secret.')
        return {'token': token}
    if kind == 'google_drive':
        url = (config.get('folder_url') or '').strip()
        if not re.match(r'^https://drive\.google\.com/', url):
            raise IntegrationError('Paste a Google Drive folder link (https://drive.google.com/...).')
        return {'folder_url': url, 'folder_name': (config.get('folder_name') or '').strip()[:120]}
    raise IntegrationError('Unknown app.')


# ── checking a connection ──────────────────────────────────────────────

def verify(integration):
    """Check the connection works. Returns (message, details) or raises."""
    kind, cfg = integration.type, integration.config
    ws_name = integration.workspace.name
    if kind == 'github':
        resp = _request('GET', f"https://api.github.com/repos/{cfg['repo']}", 'GitHub',
                        headers={'Authorization': f"Bearer {cfg['token']}", 'Accept': 'application/vnd.github+json'})
        repo = resp.json()
        details = {
            'repo_name': repo.get('full_name'), 'repo_url': repo.get('html_url'),
            'open_issues': repo.get('open_issues_count'), 'stars': repo.get('stargazers_count'),
            'pushed_at': repo.get('pushed_at'), 'private': repo.get('private'),
        }
        return f"Connected to {details['repo_name']}.", details
    if kind == 'notion':
        resp = _request('GET', 'https://api.notion.com/v1/users/me', 'Notion',
                        headers={'Authorization': f"Bearer {cfg['token']}", 'Notion-Version': '2022-06-28'})
        me = resp.json()
        workspace = (me.get('bot') or {}).get('workspace_name')
        details = {'bot_name': me.get('name'), 'notion_workspace': workspace}
        return f"Connected to Notion{f' ({workspace})' if workspace else ''}.", details
    if kind == 'google_drive':
        return 'Folder link saved. Everyone in the workspace can open it from here.', {}
    # Slack, webhook and email: send a real test message.
    send(integration, 'test', f'RemoTeam is connected to {ws_name}',
         'This is a test message. Team updates you picked will arrive here.', link='/integrations')
    where = {'slack': 'Slack', 'webhook': 'your webhook', 'email': 'the email addresses'}[kind]
    message = f'Test message sent to {where}.'
    if kind == 'email' and 'console' in settings.EMAIL_BACKEND:
        message = ("Saved, but this server isn't set up to send real email yet (EMAIL_HOST_USER and "
                   'EMAIL_HOST_PASSWORD are missing), so messages only go to the server log.')
    return message, {}


# ── sending an event ───────────────────────────────────────────────────

def _absolute(link):
    if not link:
        return ''
    return link if link.startswith('http') else f"{settings.FRONTEND_URL.rstrip('/')}{link}"


def send(integration, event, title, text, link='', data=None):
    kind, cfg = integration.type, integration.config
    url = _absolute(link)
    if kind == 'slack':
        body = {'text': f'*{title}*\n{text}' + (f'\n<{url}|Open in RemoTeam>' if url else '')}
        _request('POST', cfg['webhook_url'], 'Slack', json=body)
    elif kind == 'webhook':
        _check_public_https(cfg['url'], 'webhook address')
        payload = json.dumps({
            'event': event, 'title': title, 'text': text, 'link': url, 'data': data or {},
            'workspace': {'id': integration.workspace_id, 'name': integration.workspace.name},
            'sent_at': timezone.now().isoformat(),
        }, default=str).encode()
        headers = {'Content-Type': 'application/json', 'X-RemoTeam-Event': event}
        if cfg.get('secret'):
            digest = hmac.new(cfg['secret'].encode(), payload, hashlib.sha256).hexdigest()
            headers['X-RemoTeam-Signature'] = f'sha256={digest}'
        _request('POST', cfg['url'], 'The webhook', data=payload, headers=headers)
    elif kind == 'email':
        body = f'{text}\n\n{url}' if url else text
        try:
            send_mail(f'[{integration.workspace.name}] {title}', body, settings.DEFAULT_FROM_EMAIL,
                      cfg['recipients'], fail_silently=False)
        except Exception:
            raise IntegrationError("The mail server didn't accept the message. Check the server's email settings.")
    else:
        raise IntegrationError('This app does not receive team updates.')
