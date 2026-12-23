// Privacy Policy, Terms of Use and Cookies & Storage, written from how
// RemoTeam actually works. One page component, one route per document.
import { Fragment, useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Accessibility, ArrowRight, Clock, Cookie, FileText, Lock, Mail, Printer, ShieldCheck } from 'lucide-react';
import { MARKETING_SHARED_STYLES } from '../styles/marketingShared';
import { SITE_MAX, SITE_PAD } from '../styles/site';

const UPDATED = '22 December 2026';

// Text may hold links written as [words](/path).
function Rich({ text }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, i) => {
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (!m) return <Fragment key={i}>{part}</Fragment>;
    return m[2].startsWith('/') ? <Link key={i} to={m[2]}>{m[1]}</Link>
      : <a key={i} href={m[2]} target="_blank" rel="noopener noreferrer">{m[1]}</a>;
  });
}

const DOCS = {
  '/privacy': {
    key: 'privacy', icon: ShieldCheck, title: 'Privacy Policy',
    tagline: 'What we collect, why, who can see it, and the choices you have.',
    short: [
      'We collect what RemoTeam needs to work: your account, what your team adds to its workspace, and basic technical data.',
      'We do not sell personal data, show ads, or use your content to train AI models.',
      'AI features send your request to Google\'s Gemini service only when you use them. In hiring, a person always makes the decision.',
      'You can see, correct and delete your information. Ask us any time.',
    ],
    sections: [
      { id: 'who', title: 'Who we are', blocks: [
        { p: 'RemoTeam is a workspace for remote teams: projects, tasks, chat, meetings, time tracking, HR and hiring tools. It is run from Kigali, Rwanda. In this policy, "we" and "us" mean the RemoTeam team.' },
        { p: 'When a company, school or other organization uses RemoTeam for its people, that organization decides what goes into its workspace and who can see it. We store and process that content for the organization, to provide the service.' },
      ] },
      { id: 'collect', title: 'What we collect', blocks: [
        { list: [
          'Your account: your name, email address and password. We never store the password itself, only a salted hash of it. You can add a photo, a short bio and a phone number.',
          'What your team adds: projects, tasks, messages, files, notes, wiki pages, meetings, polls, survey answers, time entries, leave requests and everything else you create in a workspace.',
          'Hiring: when someone applies through a vacancy link, their details, CV and answers, and the screening notes and scores that go with the application.',
          'HR records: what workspace owners and managers add to staff profiles, such as position, department, and (visible only to them and the employee) pay and home address.',
          'Activity: whether you are online, when you were last active, your notifications, and a log of changes in each workspace (who did what, and when).',
          'Technical data: your IP address and browser details reach our servers with every request. We keep the IP address for a few minutes to stop repeated requests (rate limiting). Our hosting provider keeps standard server logs. If error reporting is on, reports with technical details about the error go to Sentry.',
          'Messages to us: what you send through the contact form or the service desk.',
        ] },
      ] },
      { id: 'use', title: 'How we use it', blocks: [
        { list: [
          'To run RemoTeam: show your workspace to its members, deliver messages and notifications, and send emails such as invitations and password resets.',
          'To keep accounts safe: signing in, rate limiting and preventing abuse.',
          'To answer you when you contact us or report a problem.',
          'To keep the service reliable, using error reports and logs.',
          'To meet legal obligations.',
        ] },
        { p: 'We do not sell personal data, we do not show advertising, and we do not use workspace content to train AI models.' },
      ] },
      { id: 'ai', title: 'AI features', blocks: [
        { p: 'Some features use Google\'s Gemini AI service: the AI assistant, AI answers in search, and AI Candidate Screening. When you use one of them, your request and the workspace content it needs (for example, a CV and the vacancy\'s criteria) are sent to Gemini, and the answer comes back to RemoTeam. Google processes this under its Gemini API terms. If you don\'t use these features, nothing is sent to Gemini.' },
        { p: 'AI answers can be wrong, so treat them as suggestions. In hiring, the AI never rejects a candidate: it explains its assessment, and a person makes every decision.' },
      ] },
      { id: 'share', title: 'Who can see your information', blocks: [
        { p: 'Inside a workspace, members see what their role allows (owner, manager, member or guest). Some things are limited further: direct messages are only seen by the people in them, private channels by their members, pay and home address in HR records by the workspace\'s owners and managers and the employee, and applications by the people who run hiring.' },
        { p: 'We use a few service providers to run RemoTeam. They handle data only to provide their service to us:' },
        { list: [
          'Hosting: the servers and database that run RemoTeam and deliver the website.',
          'Google: Gemini for AI features, and Google Translate for the language menu (see [Cookies & Storage](/cookies)).',
          'Email delivery, for invitations, password resets and other emails.',
          'File storage, when a workspace\'s uploads are kept in cloud storage.',
          'Sentry, for error reports, when error reporting is on.',
        ] },
        { p: 'We share information with authorities only when the law requires it.' },
      ] },
      { id: 'where', title: 'Where it is stored', blocks: [
        { p: 'Our servers and service providers may be in a country other than yours. When personal data is transferred to another country, we do so as the law allows.' },
      ] },
      { id: 'keep', title: 'How long we keep it', blocks: [
        { list: [
          'Your account: while it exists. Ask us to delete it and we will.',
          'Workspace content: until people with the right role remove it. When an owner deletes a workspace, its content is deleted with it.',
          'Applications: until the hiring team deletes them.',
          'Rate-limiting records: a few minutes.',
          'Backups kept by our hosting provider are replaced on a rolling basis, so deleted data disappears from them over time.',
        ] },
      ] },
      { id: 'security', title: 'How we protect it', blocks: [
        { list: [
          'Connections to RemoTeam use HTTPS.',
          'Passwords are stored only as salted hashes, never as the password itself.',
          'Access inside each workspace follows people\'s roles.',
          'Sign-in tokens expire after a day, and renewal tokens after a week.',
          'Candidate documents are never available at a public address: people open them through RemoTeam, and only if they are allowed to.',
          'Repeated requests from the same address are slowed down, to stop password guessing.',
        ] },
        { p: 'No system is perfectly secure. If you find a security problem, please [tell us](/contact).' },
      ] },
      { id: 'rights', title: 'Your rights', blocks: [
        { p: 'You can ask us to give you a copy of your personal data, correct it, delete it, or stop or limit how we use it. You can correct your name, photo and other profile details yourself in Settings.' },
        { p: 'For content in an organization\'s workspace, start with that workspace\'s owner: they control it. We will help them answer you.' },
        { p: 'We handle personal data in line with Rwanda\'s Law No. 058/2021 of 13/10/2021 relating to the protection of personal data and privacy, and other data protection laws where they apply to you. If you are unhappy with how we handled your request, you can complain to the National Cyber Security Authority (NCSA) in Rwanda, or to the data protection authority where you live.' },
      ] },
      { id: 'children', title: 'Children', blocks: [
        { p: 'RemoTeam is not meant for anyone under 16. If you believe a child has given us personal data, contact us and we will delete it.' },
      ] },
      { id: 'changes', title: 'Changes to this policy', blocks: [
        { p: 'When we change this policy, we update the date at the top. If a change matters, we tell you in RemoTeam or by email before it takes effect.' },
      ] },
    ],
  },

  '/terms': {
    key: 'terms', icon: FileText, title: 'Terms of Use',
    tagline: 'The agreement between you and RemoTeam when you use it.',
    short: [
      'Use RemoTeam lawfully and respectfully, and keep your account secure.',
      'Your content stays yours. We only use it to run the service for you.',
      'Check AI results before relying on them. People, not the AI, make hiring decisions.',
      'You can stop using RemoTeam and ask us to delete your account at any time.',
    ],
    sections: [
      { id: 'agreement', title: 'Agreeing to these terms', blocks: [
        { p: 'By creating an account or using RemoTeam, you agree to these terms and to our [Privacy Policy](/privacy). If you use RemoTeam for an organization, you confirm that you are allowed to accept these terms for it.' },
      ] },
      { id: 'accounts', title: 'Your account', blocks: [
        { list: [
          'You must be at least 16 years old.',
          'Give accurate information and keep it up to date.',
          'Keep your password private, and don\'t use it for other sites.',
          'You are responsible for what happens in your account. Tell us straight away if you think someone else is using it.',
          'An account is for one person.',
        ] },
      ] },
      { id: 'workspaces', title: 'Workspaces and roles', blocks: [
        { p: 'The person who creates a workspace is its owner. Owners decide who joins and which role each person has. Owners and managers can manage the workspace\'s members and content. If you join an organization\'s workspace, the organization may also have its own rules for using it.' },
      ] },
      { id: 'content', title: 'Your content', blocks: [
        { p: 'You keep ownership of everything you add to RemoTeam. You allow us to store, process and show it to the people who are allowed to see it, only to provide the service. That includes sending it to our service providers when needed, for example to Gemini when you use an AI feature.' },
        { p: 'Only upload content you have the right to share. If you add other people\'s personal data, such as applicants\' CVs, you are responsible for having a lawful reason to use it and for telling those people how it will be used.' },
      ] },
      { id: 'acceptable', title: 'What is not allowed', blocks: [
        { list: [
          'Breaking the law, or helping others to break it.',
          'Harassing, threatening or discriminating against people.',
          'Uploading malware, or content you have no right to share.',
          'Sending spam or unwanted invitations.',
          'Trying to get into accounts, workspaces or data that are not yours, or to get around security or limits.',
          'Overloading the service, or copying it with automated tools.',
          'Pretending to be someone else.',
          'Using AI Candidate Screening to discriminate unlawfully, or letting it decide about people without a person reviewing the decision.',
        ] },
      ] },
      { id: 'ai', title: 'AI features', blocks: [
        { p: 'AI results can be incomplete or wrong. Check them before you rely on them. In hiring, AI Candidate Screening gives explained suggestions; your team makes the decisions and is responsible for them.' },
      ] },
      { id: 'plans', title: 'Plans and payment', blocks: [
        { p: 'Plans and prices are shown on the [Pricing](/pricing) page. You will never be charged without first agreeing to a price. If we change what a plan includes or costs, we will tell you before the change applies to you.' },
      ] },
      { id: 'service', title: 'Changes to the service', blocks: [
        { p: 'We work to keep RemoTeam available and reliable, but we cannot promise it will never be interrupted. We improve RemoTeam all the time and may change or remove features. If a change takes away something important, we will tell you in advance.' },
      ] },
      { id: 'ending', title: 'Ending your use', blocks: [
        { p: 'You can stop using RemoTeam whenever you like and ask us to delete your account. We may suspend or close an account that breaks these terms or puts other people at risk. Where we can, we will warn you first and explain why.' },
      ] },
      { id: 'liability', title: 'Our responsibility', blocks: [
        { p: 'RemoTeam is provided as it is, as far as the law allows. We are not responsible for losses we could not reasonably foresee or prevent, or for content that users add. Nothing in these terms limits responsibility that the law does not allow us to limit, and your rights as a consumer are not affected.' },
      ] },
      { id: 'others', title: 'Other services', blocks: [
        { p: 'If you connect RemoTeam to another service (for example Slack or a webhook), that service\'s own terms also apply to what you send to it.' },
      ] },
      { id: 'law', title: 'Law', blocks: [
        { p: 'These terms are governed by the laws of Rwanda. Disputes go to the courts of Rwanda, unless the law where you live gives you the right to go to your local courts.' },
      ] },
      { id: 'changes', title: 'Changes to these terms', blocks: [
        { p: 'When we change these terms, we update the date at the top. If a change matters, we tell you before it takes effect. If you keep using RemoTeam after that, the new terms apply.' },
      ] },
    ],
  },

  '/cookies': {
    key: 'cookies', icon: Cookie, title: 'Cookies & Storage',
    tagline: 'What RemoTeam keeps in your browser, and how to clear it.',
    short: [
      'No advertising or tracking cookies.',
      'Your browser keeps your sign-in and preferences so RemoTeam works as you left it.',
      'The language menu uses Google Translate, which is loaded from Google.',
    ],
    sections: [
      { id: 'storage', title: 'What we keep in your browser', blocks: [
        { p: 'RemoTeam mostly uses your browser\'s local storage rather than cookies. It stays on your device and is only read by RemoTeam.' },
        { table: { head: ['What', 'Why', 'How long'], rows: [
          ['Sign-in tokens', 'Keep you signed in', 'Until you log out, or they expire (a day, renewed for up to a week)'],
          ['Your profile and workspace list', 'Show your name and workspaces straight away', 'Until you log out'],
          ['Preferences', 'Theme, region and language, sidebar and layout choices', 'Until you clear them'],
          ['Drafts and shortcuts', 'Unsent chat messages, the last conversation you opened, starred projects and files', 'Until sent, or until you clear them'],
          ['Data of a few features', 'Some features (for example check-ins and some team profile details) still keep their data only in your browser', 'Until you clear them'],
        ] } },
        { p: 'The app also stores copies of its own files (code, styles and images, never your data) so that pages open quickly and still load on a poor connection.' },
      ] },
      { id: 'cookies', title: 'Cookies', blocks: [
        { table: { head: ['Cookie', 'Set by', 'Why'], rows: [
          ['googtrans', 'RemoTeam and Google Translate', 'Remembers the language you chose. Removed when you switch back to English.'],
          ['csrftoken, sessionid', 'RemoTeam', 'Only for staff who sign in to the administration site.'],
        ] } },
        { p: 'Google Translate is loaded from Google on every page so the language menu can work. Like any website request, this tells Google your IP address and browser. When you choose another language, the text of the page is sent to Google to be translated. Google may set its own cookies; see [Google\'s privacy policy](https://policies.google.com/privacy).' },
      ] },
      { id: 'control', title: 'Your choices', blocks: [
        { list: [
          'Log out to remove your sign-in tokens from the browser.',
          'Choose English in the language menu to remove the language cookie.',
          'Clear this site\'s data in your browser settings to remove everything RemoTeam stored. You will need to sign in again.',
          'If your browser blocks storage for this site, you cannot stay signed in.',
        ] },
        { p: 'For how we handle personal data in general, read our [Privacy Policy](/privacy).' },
      ] },
    ],
  },
};

const TABS = [['/privacy', 'Privacy Policy', 'Privacy'], ['/terms', 'Terms of Use', 'Terms'], ['/cookies', 'Cookies & Storage', 'Cookies']];

const RELATED = [
  { to: '/privacy', label: 'Privacy Policy', icon: ShieldCheck },
  { to: '/terms', label: 'Terms of Use', icon: FileText },
  { to: '/cookies', label: 'Cookies & Storage', icon: Cookie },
  { to: '/security-info', label: 'How we keep data safe', icon: Lock },
  { to: '/accessibility-info', label: 'Accessibility', icon: Accessibility },
];

// Minutes to read at about 220 words a minute, counted from the text itself.
function readingMinutes(doc) {
  const text = [...doc.short];
  doc.sections.forEach(s => s.blocks.forEach(b => {
    if (b.p) text.push(b.p);
    if (b.list) text.push(...b.list);
    if (b.table) b.table.rows.forEach(r => text.push(...r));
  }));
  const words = text.join(' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export default function Legal() {
  const { pathname, hash } = useLocation();
  const doc = DOCS[pathname] || DOCS['/privacy'];
  const Icon = doc.icon;
  const minutes = useMemo(() => readingMinutes(doc), [doc]);

  useEffect(() => {
    document.title = `${doc.title} | RemoTeam`;
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [doc, hash]);

  return (
    <div className="lg-root">
      <style>{MARKETING_SHARED_STYLES + styles}</style>

      <section className="lg-hero">
        <span className="lg-hero-icon" aria-hidden="true"><Icon size={26} /></span>
        <h1 className="lg-title">{doc.title}</h1>
        <p className="lg-tagline">{doc.tagline}</p>
        <p className="lg-updated">Last updated {UPDATED}</p>
        <nav className="lg-tabs" aria-label="Legal documents">
          {TABS.map(([to, label, short]) => (
            <Link key={to} to={to} aria-label={label} className={`lg-tab${to === pathname ? ' is-active' : ''}`} aria-current={to === pathname ? 'page' : undefined}>
              <span className="lg-tab-long">{label}</span><span className="lg-tab-short" aria-hidden="true">{short}</span>
            </Link>
          ))}
        </nav>
      </section>

      <div className="lg-body">
        <aside className="lg-toc" aria-label="On this page">
          <div className="lg-toc-title">On this page</div>
          <ol>
            {doc.sections.map((s, i) => <li key={s.id}><a href={`#${s.id}`}><span>{i + 1}</span>{s.title}</a></li>)}
          </ol>
        </aside>

        <article className="lg-article" data-legal={doc.key}>
          <div className="lg-short">
            <h2>In short</h2>
            <ul>{doc.short.map(t => <li key={t}>{t}</li>)}</ul>
            <p>The sections below give the details.</p>
          </div>

          {doc.sections.map((s, i) => (
            <section key={s.id} id={s.id} className="lg-section">
              <h2><span className="lg-num">{i + 1}</span>{s.title}</h2>
              {s.blocks.map((b, bi) => {
                if (b.p) return <p key={bi}><Rich text={b.p} /></p>;
                if (b.list) return <ul key={bi}>{b.list.map(t => <li key={t}><Rich text={t} /></li>)}</ul>;
                if (b.table) {
                  return (
                    <div key={bi} className="lg-table-wrap">
                      <table className="lg-table">
                        <thead><tr>{b.table.head.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
                        <tbody>{b.table.rows.map(r => <tr key={r[0]}>{r.map((c, ci) => (ci === 0 ? <th key={ci} scope="row">{c}</th> : <td key={ci}>{c}</td>))}</tr>)}</tbody>
                      </table>
                    </div>
                  );
                }
                return null;
              })}
            </section>
          ))}
        </article>

        <aside className="lg-side" aria-label="About this document" data-legal-side>
          <div className="lg-card">
            <div className="lg-card-title">At a glance</div>
            <dl className="lg-facts">
              <div><dt>Last updated</dt><dd>{UPDATED}</dd></div>
              <div><dt>Sections</dt><dd>{doc.sections.length}</dd></div>
              <div><dt>Reading time</dt><dd><Clock size={13} aria-hidden="true" /> About {minutes} min</dd></div>
            </dl>
            <button type="button" className="lg-print" onClick={() => window.print()} data-legal-print>
              <Printer size={15} aria-hidden="true" /> Print or save as PDF
            </button>
          </div>

          <nav className="lg-card" aria-label="Related pages">
            <div className="lg-card-title">Related</div>
            <ul className="lg-related">
              {RELATED.filter(r => r.to !== pathname).map(r => (
                <li key={r.to}><Link to={r.to}><r.icon size={15} aria-hidden="true" />{r.label}<ArrowRight size={13} className="lg-related-go" aria-hidden="true" /></Link></li>
              ))}
            </ul>
          </nav>

          <div className="lg-card lg-card-ask" data-legal-contact>
            <div className="lg-card-title">Questions?</div>
            <p>Ask us about your data or these terms. We reply in plain words.</p>
            <Link to="/contact" className="fp-cta-primary"><Mail size={15} aria-hidden="true" /> Contact us</Link>
            <Link to="/help" className="lg-help-link">Help center <ArrowRight size={13} aria-hidden="true" /></Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

const styles = `
  .lg-root { min-height: 100vh; background: var(--bg); color: var(--text); }
  .lg-hero { text-align: center; padding: 40px clamp(16px,4vw,40px) 0; border-bottom: 1px solid var(--border); }
  .lg-hero-icon { width: 54px; height: 54px; border-radius: 16px; display: inline-flex; align-items: center; justify-content: center; background: rgba(25,118,210,0.1); color: #1565C0; margin-bottom: 14px; }
  .lg-title { font-size: clamp(32px,5vw,48px); font-weight: 900; letter-spacing: -0.035em; margin: 0 0 8px; line-height: 1.1; }
  .lg-tagline { font-size: clamp(15px,1.6vw,18px); color: var(--text2); margin: 0 auto 8px; max-width: 620px; line-height: 1.5; }
  .lg-updated { font-size: 13px; color: var(--text3); margin: 0 0 24px; }
  .lg-tabs { display: inline-flex; gap: 4px; padding: 4px; border-radius: 12px; background: var(--bg2); border: 1px solid var(--border); margin-bottom: -21px; position: relative; max-width: 100%; overflow-x: auto; }
  .lg-tab { padding: 9px 16px; border-radius: 9px; font-size: 14px; font-weight: 700; color: var(--text2); text-decoration: none; white-space: nowrap; }
  .lg-tab:hover { color: #1565C0; }
  .lg-tab.is-active { background: #1565C0; color: #fff; }
  .lg-tab-short { display: none; }

  /* Three columns on wide screens: contents, the document, and a side panel. */
  .lg-body {
    display: grid; grid-template-columns: 240px minmax(0, 1fr) 300px; grid-template-areas: 'toc article side';
    gap: 48px; max-width: ${SITE_MAX}px; margin: 0 auto; box-sizing: border-box;
    padding: 56px ${SITE_PAD} 64px;
  }
  .lg-toc { grid-area: toc; position: sticky; top: 84px; align-self: start; }
  .lg-article { grid-area: article; }
  .lg-side { grid-area: side; align-self: start; display: flex; flex-direction: column; gap: 16px; }
  @media (min-width: 1280px) and (min-height: 820px) { .lg-side { position: sticky; top: 84px; } }
  .lg-card { padding: 18px; border-radius: 14px; background: var(--bg2); border: 1px solid var(--border); }
  .lg-card-title { font-size: 12px; font-weight: 800; color: var(--text3); text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 10px; }
  .lg-facts { margin: 0 0 14px; display: grid; gap: 8px; }
  .lg-facts div { display: flex; justify-content: space-between; gap: 12px; font-size: 13.5px; }
  .lg-facts dt { color: var(--text3); }
  .lg-facts dd { margin: 0; color: var(--text); font-weight: 700; display: inline-flex; align-items: center; gap: 5px; text-align: right; }
  .lg-print { width: 100%; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 9px 14px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg); color: var(--text); font-size: 13.5px; font-weight: 700; cursor: pointer; font-family: inherit; }
  .lg-print:hover { border-color: #1565C0; color: #1565C0; }
  .lg-print:focus-visible, .lg-related a:focus-visible, .lg-help-link:focus-visible { outline: 2px solid #1976D2; outline-offset: 2px; }
  .lg-related { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  .lg-related a { display: flex; align-items: center; gap: 9px; padding: 8px 8px; margin: 0 -8px; border-radius: 8px; font-size: 14px; font-weight: 600; color: var(--text); text-decoration: none; }
  .lg-related a svg:first-child { color: #1976D2; flex-shrink: 0; }
  .lg-related a:hover { background: rgba(25,118,210,0.08); color: #1565C0; }
  .lg-related-go { margin-left: auto; color: var(--text3); }
  .lg-card-ask p { font-size: 13.5px; color: var(--text2); line-height: 1.55; margin: 0 0 14px; }
  .lg-card-ask .fp-cta-primary { width: 100%; justify-content: center; box-sizing: border-box; }
  .lg-help-link { display: inline-flex; align-items: center; gap: 5px; margin-top: 10px; font-size: 13.5px; font-weight: 700; color: #1565C0; text-decoration: none; }
  .lg-help-link:hover { text-decoration: underline; }
  .lg-toc-title { font-size: 12px; font-weight: 800; color: var(--text3); text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 10px; }
  .lg-toc ol { list-style: none; margin: 0; padding: 0; border-left: 2px solid var(--border); }
  .lg-toc a { display: flex; gap: 8px; padding: 6px 12px; margin-left: -2px; border-left: 2px solid transparent; font-size: 13.5px; color: var(--text2); text-decoration: none; line-height: 1.4; }
  .lg-toc a:hover { color: #1565C0; border-left-color: #1565C0; }
  .lg-toc a span { color: var(--text3); font-weight: 700; min-width: 16px; }

  .lg-article { min-width: 0; font-size: 16px; line-height: 1.75; color: var(--text2); }
  .lg-article a { color: #1565C0; font-weight: 600; }
  .lg-short { padding: 20px 22px; border-radius: 14px; background: rgba(25,118,210,0.06); border: 1px solid rgba(25,118,210,0.22); margin-bottom: 36px; }
  .lg-short h2 { font-size: 17px; font-weight: 800; color: #0D47A1; margin: 0 0 8px; }
  .lg-short ul { margin: 0 0 8px; padding-left: 20px; color: var(--text); list-style: disc; }
  .lg-short li::marker { color: #1976D2; }
  .lg-short li { margin: 4px 0; }
  .lg-short p { margin: 0; font-size: 13.5px; color: var(--text3); }
  .lg-section { scroll-margin-top: 84px; padding-bottom: 8px; }
  .lg-section + .lg-section { border-top: 1px solid var(--border); padding-top: 24px; }
  .lg-section h2 { display: flex; align-items: center; gap: 10px; font-size: 21px; font-weight: 800; color: var(--text); margin: 0 0 12px; letter-spacing: -0.01em; }
  .lg-num { width: 28px; height: 28px; border-radius: 8px; background: rgba(25,118,210,0.1); color: #1565C0; font-size: 13px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .lg-section p { margin: 0 0 14px; }
  .lg-section ul { margin: 0 0 16px; padding-left: 22px; list-style: disc; }
  .lg-section li { margin: 6px 0; }
  .lg-section li::marker { color: #1976D2; }
  .lg-table-wrap { overflow-x: auto; margin: 0 0 16px; border: 1px solid var(--border); border-radius: 12px; }
  .lg-table { width: 100%; border-collapse: collapse; font-size: 14px; min-width: 520px; }
  .lg-table th, .lg-table td { text-align: left; padding: 11px 14px; border-bottom: 1px solid var(--border); vertical-align: top; }
  .lg-table thead th { background: var(--bg2); font-size: 12px; font-weight: 800; color: var(--text3); text-transform: uppercase; letter-spacing: 0.05em; }
  .lg-table tbody th { color: var(--text); font-weight: 700; white-space: nowrap; }
  .lg-table tr:last-child th, .lg-table tr:last-child td { border-bottom: none; }

  /* Medium screens: the side panel moves under the document as a row of cards. */
  @media (max-width: 1279px) {
    .lg-body { grid-template-columns: 230px minmax(0, 1fr); grid-template-areas: 'toc article' '. side'; gap: 40px; }
    .lg-side { position: static; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
  }
  @media (max-width: 900px) {
    .lg-body { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'toc' 'article' 'side'; gap: 20px; padding-top: 48px; }
    .lg-side { grid-template-columns: minmax(0, 1fr); }
    .lg-toc { position: static; padding: 14px 16px; border: 1px solid var(--border); border-radius: 12px; background: var(--bg2); }
    .lg-toc ol { columns: 2; column-gap: 16px; border-left: none; }
    .lg-toc a { margin-left: 0; border-left: none; padding: 4px 0; }
  }
  @media (max-width: 520px) {
    .lg-toc ol { columns: 1; }
    .lg-tab { padding: 8px 14px; font-size: 13.5px; }
    .lg-tab-long { display: none; }
    .lg-tab-short { display: inline; }
  }
  @media print {
    .lg-tabs, .lg-toc, .lg-side { display: none; }
    .lg-body { display: block; padding: 0; }
  }
`;
