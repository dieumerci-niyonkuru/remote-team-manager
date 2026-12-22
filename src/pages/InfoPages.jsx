import { Link, useLocation } from 'react-router-dom';
import { MARKETING_SHARED_STYLES } from '../styles/marketingShared';
import {
  ArrowRight, Newspaper, Users, Briefcase, Mail, Phone,
  MapPin, Image, Palette, PenTool, Code, Heart, Shield, Globe,
  Star, Award, Building, BookOpen, Zap, ExternalLink, MessageSquare,
  Sparkles, Eye, Lock, Server, CheckCircle, Cpu, Accessibility,
  Monitor, Layers, FileText, TrendingUp, Target, Clock
} from 'lucide-react';

// These pages say only what is true today. Where there is nothing to show
// yet (no blog posts, no customer stories, no open jobs), the page says so
// and points somewhere useful, instead of showing made-up content.
const PAGE_DATA = {
  '/blog': {
    icon: Newspaper,
    title: 'Blog',
    tagline: 'Notes on remote work and RemoTeam',
    desc: 'We have not published any posts yet. Until we do, these pages explain how RemoTeam works.',
    sections: [
      {
        heading: 'Read instead',
        cards: [
          { title: 'Documentation', excerpt: 'What each part of RemoTeam does and how to use it.', tag: 'Docs', to: '/docs', cta: 'Open the docs' },
          { title: 'Help Center', excerpt: 'Answers to common questions about accounts, privacy and security.', tag: 'Help', to: '/help', cta: 'Get help' },
          { title: 'About RemoTeam', excerpt: 'Who is building RemoTeam, and why.', tag: 'Company', to: '/about', cta: 'Read our story' },
        ],
      },
    ],
  },
  '/engineering-blog': {
    icon: Code,
    title: 'Engineering Blog',
    tagline: 'How RemoTeam is built',
    desc: 'No engineering posts yet. Here is what RemoTeam runs on today.',
    sections: [
      {
        heading: 'What RemoTeam runs on',
        cards: [
          { title: 'React web app', excerpt: 'The interface is a React app that works in any modern browser, on computers and phones.', tag: 'Frontend' },
          { title: 'Django REST API', excerpt: 'A Django server stores each workspace and checks who may see what on every request.', tag: 'Backend' },
          { title: 'Live updates', excerpt: 'Chat messages, typing and online status arrive live over WebSockets, using Django Channels.', tag: 'Real time' },
          { title: 'Video calls', excerpt: 'Calls connect browsers directly with WebRTC, which is why they suit small groups.', tag: 'Video' },
          { title: 'RemoTeam AI', excerpt: 'The assistant uses Google Gemini. It only sends what a question needs, and only from workspaces you belong to.', tag: 'AI' },
          { title: 'Automated tests', excerpt: 'A test suite checks the server on every change, including who can see and change what.', tag: 'Quality' },
        ],
      },
    ],
  },
  '/design-blog': {
    icon: PenTool,
    title: 'Design Blog',
    tagline: 'How RemoTeam looks and feels',
    desc: 'No design posts yet. These are the rules our design follows.',
    sections: [
      {
        heading: 'Design rules',
        cards: [
          { title: 'One blue palette', excerpt: 'RemoTeam uses one family of blues, with green only for "online" and red only for errors.', tag: 'Color', to: '/brand', cta: 'See the colors' },
          { title: 'Light and dark', excerpt: 'Every page has a light and a dark theme. Choose yours in Settings.', tag: 'Themes' },
          { title: 'Phones too', excerpt: 'Pages are checked at phone width as well as on large screens.', tag: 'Mobile' },
          { title: 'Plain words', excerpt: 'Buttons and messages say what they do in everyday language.', tag: 'Writing' },
        ],
      },
    ],
  },
  '/community': {
    icon: Users,
    title: 'Community',
    tagline: 'People who use RemoTeam',
    desc: 'There is no community forum yet. If you use RemoTeam and want to ask a question or share an idea, write to us.',
    sections: [
      {
        heading: 'Get in touch',
        cards: [
          { title: 'Ask a question', excerpt: 'Email us and we will answer.', tag: 'Email', href: 'mailto:dieumercin21@gmail.com?subject=RemoTeam question', cta: 'Email us' },
          { title: 'Suggest a feature', excerpt: 'Tell us what would make RemoTeam more useful for your team.', tag: 'Ideas', href: 'mailto:dieumercin21@gmail.com?subject=Feature idea', cta: 'Send an idea' },
          { title: 'Templates', excerpt: 'Start a workspace from a ready-made template for your kind of team.', tag: 'Templates', to: '/templates', cta: 'See templates' },
        ],
      },
    ],
  },
  '/customer-stories': {
    icon: Star,
    title: 'Customer Stories',
    tagline: 'Teams using RemoTeam',
    desc: 'RemoTeam is new, and we have no customer stories to share yet. We would rather show none than make them up. Here is what teams can use it for.',
    sections: [
      {
        heading: 'What teams use it for',
        cards: [
          { title: 'Daily teamwork', excerpt: 'Channels, direct messages, shared files and video calls in one place.', tag: 'Communication', to: '/chat', cta: 'Open Chat' },
          { title: 'Projects and deadlines', excerpt: 'Boards, tasks, work plans and a deadlines view.', tag: 'Projects', to: '/projects', cta: 'Open Projects' },
          { title: 'People and hiring', excerpt: 'Employee records, time off, job posts and AI candidate screening.', tag: 'HR', to: '/hr', cta: 'Open Employees' },
          { title: 'Clients and money', excerpt: 'Invoices, expenses, contracts and a help desk.', tag: 'Finance', to: '/invoices', cta: 'Open Invoices' },
        ],
      },
    ],
  },
  '/partner-program': {
    icon: Award,
    title: 'Partner Program',
    tagline: 'Work with RemoTeam',
    desc: 'There is no partner program yet. If you would like to build on RemoTeam, offer it to your clients or help teams set it up, we would be glad to talk.',
    sections: [
      {
        heading: 'Talk to us',
        cards: [
          { title: 'Partnerships', excerpt: 'Tell us who you are and what you have in mind.', tag: 'Partners', href: 'mailto:dieumercin21@gmail.com?subject=Partnership Inquiry', cta: 'Email us' },
          { title: 'Connect your tools', excerpt: 'RemoTeam can already send updates to your own system with a webhook.', tag: 'Integrations', to: '/integrations', cta: 'See connected apps' },
        ],
      },
    ],
  },
  '/news': {
    icon: Newspaper,
    title: 'News & Press',
    tagline: 'News about RemoTeam',
    desc: 'No news or press releases yet. To learn about RemoTeam and the people behind it, read About.',
    sections: [
      {
        heading: 'Learn more',
        cards: [
          { title: 'About RemoTeam', excerpt: 'Our story, our mission and the people building it.', tag: 'Company', to: '/about', cta: 'Read our story' },
          { title: 'Press questions', excerpt: 'For interviews or press questions, email us.', tag: 'Press', href: 'mailto:dieumercin21@gmail.com?subject=Press Inquiry', cta: 'Email us' },
        ],
      },
    ],
  },
  '/media-kit': {
    icon: Image,
    title: 'Media Kit',
    tagline: 'Logos and facts for the press',
    desc: 'A downloadable media kit is not ready yet. Our colors, type and logo rules are in the Brand Center, and we can send logo files on request.',
    sections: [
      {
        heading: 'What we can share',
        cards: [
          { title: 'Brand Center', excerpt: 'Colors, typography, icons and logo rules.', tag: 'Brand', to: '/brand', cta: 'Open the Brand Center' },
          { title: 'Logo files', excerpt: 'Email us and we will send the RemoTeam logo files you need.', tag: 'Logos', href: 'mailto:dieumercin21@gmail.com?subject=Logo files', cta: 'Ask for logos' },
          { title: 'Company facts', excerpt: 'Who we are, where we are based, and why we started RemoTeam.', tag: 'Facts', to: '/about', cta: 'Read About' },
        ],
      },
    ],
  },
  '/brand': {
    icon: Palette,
    title: 'Brand Center',
    tagline: 'The RemoTeam visual identity',
    desc: 'Everything you need to represent RemoTeam correctly — colors, typography, logo usage, and brand voice.',
    sections: [
      {
        heading: 'Brand Elements',
        cards: [
          { title: 'Color Palette', excerpt: 'Primary Blue #1976D2, Dark Blue #1565C0, Medium Blue #2196F3, Light Blue #42A5F5. Always use our blue palette.', tag: 'Colors', link: true },
          { title: 'Typography', excerpt: 'Inter is our primary typeface. Bold for headings, regular for body text. System fallbacks for performance.', tag: 'Type', link: true },
          { title: 'Logo Usage', excerpt: 'Minimum clear space, minimum size, and do-not guidelines for using the RemoTeam logo.', tag: 'Logo', link: true },
          { title: 'Iconography', excerpt: 'We use Lucide icons throughout the product. Outlined style, 24px default, 1.5px stroke weight.', tag: 'Icons', link: true },
          { title: 'Photography Style', excerpt: 'Authentic, diverse, natural lighting. Show real people collaborating, not stock-photo perfection.', tag: 'Photos', link: true },
          { title: 'Brand Voice', excerpt: 'Clear, confident, helpful. We write like a knowledgeable colleague, not a corporate brochure.', tag: 'Voice', link: true },
        ],
      },
    ],
  },
  '/careers': {
    icon: Briefcase,
    title: 'Careers',
    tagline: 'Join RemoTeam',
    desc: 'There are no open positions right now. If you would like to work with us later, send us a short note about yourself.',
    sections: [
      {
        heading: 'Stay in touch',
        cards: [
          { title: 'Send a note', excerpt: 'Tell us what you do and what you would like to work on.', tag: 'Careers', href: 'mailto:dieumercin21@gmail.com?subject=Working at RemoTeam', cta: 'Email us' },
          { title: 'Hiring for your own team?', excerpt: 'Post jobs and screen applicants with RemoTeam.', tag: 'Hiring', to: '/jobs', cta: 'See Job Postings' },
        ],
      },
    ],
  },
  '/contact': {
    icon: Mail,
    title: 'Contact Us',
    tagline: 'We\'d love to hear from you',
    desc: 'Have a question, need support, or want to partner with us? Reach out through any of these channels.',
    isContact: true,
  },
  '/security-info': {
    icon: Shield,
    title: 'Security',
    tagline: 'Your data, protected by design',
    desc: 'How RemoTeam keeps accounts, workspaces and documents safe. For the full detail, read our Privacy Policy.',
    sections: [
      {
        heading: 'How we protect your workspace',
        cards: [
          { title: 'Encrypted connections', excerpt: 'RemoTeam is served over HTTPS, so everything you send and receive is encrypted on the way.', tag: 'Encryption' },
          { title: 'Safe passwords', excerpt: 'Passwords are stored only as salted hashes, never as the password itself. Sign-in tokens expire after a day.', tag: 'Accounts' },
          { title: 'Roles and permissions', excerpt: 'Every member is an Owner, Admin, Member or Guest. Channels can be private, and announcement channels can be limited to admins.', tag: 'Permissions' },
          { title: 'Activity log', excerpt: 'Each workspace keeps a log of who created, changed or deleted what, and when.', tag: 'Accountability' },
          { title: 'Private documents', excerpt: 'Candidate CVs are never available at a public address. Only the hiring team can open them, through RemoTeam.', tag: 'Hiring' },
          { title: 'Protection from abuse', excerpt: 'Repeated requests from the same address are slowed down, which stops password guessing and automated attacks.', tag: 'Rate limiting' },
        ],
      },
      {
        heading: 'Your data, your rules',
        cards: [
          { title: 'Privacy Policy', excerpt: 'What we collect, why, who can see it, and how to get a copy or have it deleted.', tag: 'Privacy', to: '/privacy' },
          { title: 'Cookies & Storage', excerpt: 'No advertising or tracking cookies. See what RemoTeam keeps in your browser.', tag: 'Cookies', to: '/cookies' },
          { title: 'Report a security problem', excerpt: 'Found something? Tell us what you found and how to see it. We look into every report.', tag: 'Disclosure', to: '/contact' },
        ],
      },
    ],
  },
  '/accessibility-info': {
    icon: Accessibility,
    title: 'Accessibility',
    tagline: 'Collaboration for everyone',
    desc: 'We want RemoTeam to work for everyone. Here is what we do today, and what is not done yet.',
    sections: [
      {
        heading: 'Where we are',
        cards: [
          { title: 'Keyboard use', excerpt: 'Menus, dialogs and chat work with the keyboard, and Escape closes dialogs. Press ? to see the shortcuts.', tag: 'Keyboard' },
          { title: 'Screen readers', excerpt: 'We label buttons and dialogs so screen readers can name them. Some pages still need work.', tag: 'Assistive tech' },
          { title: 'Light and dark themes', excerpt: 'Choose a light or a dark theme in Settings.', tag: 'Visual' },
          { title: 'Phones and zoom', excerpt: 'Pages fit phone screens, and text grows when you zoom the browser.', tag: 'Layout' },
          { title: 'Not done yet', excerpt: 'RemoTeam has not had a formal accessibility audit, and video calls do not have captions yet.', tag: 'Honest status' },
          { title: 'Report a barrier', excerpt: 'If something stops you from using RemoTeam, tell us and we will work on it.', tag: 'Feedback', href: 'mailto:dieumercin21@gmail.com?subject=Accessibility', cta: 'Tell us' },
        ],
      },
    ],
  },
  '/solutions': {
    icon: Layers,
    title: 'Solutions',
    tagline: 'RemoTeam for every team',
    desc: 'From engineering to HR, and from student teams to companies: one workspace for the way your team works.',
    sections: [
      {
        heading: 'By Team',
        cards: [
          { title: 'Engineering Teams', excerpt: 'Boards, work plans and deadlines, plus a link to your GitHub repository.', tag: 'Engineering', to: '/projects' },
          { title: 'IT & Operations', excerpt: 'A help desk for tickets, response-time targets, incidents and the equipment you look after.', tag: 'IT', to: '/service-desk' },
          { title: 'HR & People Ops', excerpt: 'Employee records, time off, benefits, job postings and AI candidate screening.', tag: 'HR', to: '/hr' },
          { title: 'Sales Teams', excerpt: 'Keep track of clients, proposals, contracts and invoices.', tag: 'Sales', to: '/clients' },
          { title: 'Marketing Teams', excerpt: 'Plan campaigns as projects, share files and keep everyone in one channel.', tag: 'Marketing', to: '/tasks' },
          { title: 'Customer Service', excerpt: 'Tickets in the help desk, answers in the knowledge base and response-time targets.', tag: 'Support', to: '/service-desk' },
        ],
      },
      {
        heading: 'By Kind of Organization',
        cards: [
          { title: 'Software Companies', excerpt: 'Boards, work plans and connected apps for teams that build software.', tag: 'Tech', to: '/projects' },
          { title: 'Agencies & Consultants', excerpt: 'Clients, proposals, contracts, time tracking and invoices in one place.', tag: 'Services', to: '/invoices' },
          { title: 'Schools & Student Teams', excerpt: 'Workspaces for classes and student projects, with a class picture, channels and deadlines.', tag: 'Education', to: '/workspaces' },
          { title: 'Nonprofits', excerpt: 'Coordinate volunteers and projects across places and time zones.', tag: 'Nonprofit', to: '/projects' },
        ],
      },
    ],
  },
};

const CONTACT_INFO = [
  { icon: Mail, label: 'Email', value: 'dieumercin21@gmail.com', href: 'mailto:dieumercin21@gmail.com' },
  { icon: Phone, label: 'Phone', value: '+250 793 516 483', href: 'tel:+250793516483' },
  { icon: MapPin, label: 'Location', value: 'Kigali, Rwanda', href: null },
];

const CONTACT_CHANNELS = [
  { title: 'Sales Inquiries', desc: 'Want to learn how RemoTeam can help your team? Ask us anything.', action: 'Email Us', href: 'mailto:dieumercin21@gmail.com?subject=Sales Inquiry' },
  { title: 'Support', desc: 'Need help with your account or a technical issue? Visit our help center or email support.', action: 'Get Support', to: '/help' },
  { title: 'Partnerships', desc: 'Interested in becoming a partner, reseller, or integrator? Let\'s talk.', action: 'Partner With Us', href: 'mailto:dieumercin21@gmail.com?subject=Partnership Inquiry' },
  { title: 'Press & Media', desc: 'For press inquiries, interview requests, and media resources.', action: 'Press Contact', href: 'mailto:dieumercin21@gmail.com?subject=Press Inquiry' },
];

export default function InfoPages() {
  const { pathname } = useLocation();
  const page = PAGE_DATA[pathname];

  if (!page) {
    return (
      <div className="ip-root">
        <style>{MARKETING_SHARED_STYLES + ipStyles}</style>
        <section className="ip-hero">
          <div className="ip-hero-bg"><div className="ip-orb ip-orb-1" /><div className="ip-orb ip-orb-2" /><div className="ip-hero-grid" /></div>
          <div className="ip-hero-content">
            <h1 className="ip-title">Page Not Found</h1>
            <p className="ip-desc">This page doesn't exist yet. Head back to the homepage or explore our features.</p>
            <div className="ip-cta-row">
              <Link to="/" className="ip-cta-primary">Go Home <ArrowRight size={15} /></Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const Icon = page.icon;

  return (
    <div className="ip-root">
      <style>{MARKETING_SHARED_STYLES + ipStyles}</style>

      <section className="ip-hero">
        <div className="ip-hero-bg"><div className="ip-orb ip-orb-1" /><div className="ip-orb ip-orb-2" /><div className="ip-hero-grid" /></div>
        <div className="ip-hero-content">
          <h1 className="ip-title">{page.title}</h1>
          <p className="ip-tagline">{page.tagline}</p>
          <p className="ip-desc">{page.desc}</p>
        </div>
      </section>

      {page.isContact && (
        <>
          <section className="ip-section">
            <div className="ip-section-inner">
              <div className="dash-heading-wrap">
                <h2 className="dash-heading"><span className="dash-line" />Get in Touch<span className="dash-line" /></h2>
              </div>
              <div className="ip-contact-grid">
                {CONTACT_INFO.map((c, i) => (
                  <div key={i} className="ip-contact-card">
                    <c.icon size={22} className="ip-contact-icon" />
                    <div className="ip-contact-label">{c.label}</div>
                    {c.href ? (
                      <a href={c.href} className="ip-contact-value">{c.value}</a>
                    ) : (
                      <span className="ip-contact-value">{c.value}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
          <section className="ip-section ip-section-alt">
            <div className="ip-section-inner">
              <div className="dash-heading-wrap">
                <h2 className="dash-heading"><span className="dash-line" />How Can We Help?<span className="dash-line" /></h2>
              </div>
              <div className="ip-cards-grid">
                {CONTACT_CHANNELS.map((ch, i) => (
                  <div key={i} className="ip-card">
                    <h3 className="ip-card-title">{ch.title}</h3>
                    <p className="ip-card-excerpt">{ch.desc}</p>
                    {ch.to ? (
                      <Link to={ch.to} className="ip-card-link">{ch.action} <ArrowRight size={13} /></Link>
                    ) : (
                      <a href={ch.href} className="ip-card-link">{ch.action} <ArrowRight size={13} /></a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {page.sections && page.sections.map((section, si) => (
        <section key={si} className={`ip-section${si % 2 === 1 ? ' ip-section-alt' : ''}`}>
          <div className="ip-section-inner">
            <div className="dash-heading-wrap">
              <h2 className="dash-heading"><span className="dash-line" />{section.heading}<span className="dash-line" /></h2>
            </div>
            <div className="ip-cards-grid">
              {section.cards.map((card, ci) => (
                <div key={ci} className="ip-card">
                  <div className="ip-card-top">
                    <span className="ip-card-tag">{card.tag}</span>
                    {card.date && <span className="ip-card-date">{card.date}</span>}
                  </div>
                  <h3 className="ip-card-title">{card.title}</h3>
                  <p className="ip-card-excerpt">{card.excerpt}</p>
                  {card.to && (
                    <Link to={card.to} className="ip-card-link">
                      {card.cta || 'Explore'} <ArrowRight size={13} />
                    </Link>
                  )}
                  {card.href && (
                    <a href={card.href} className="ip-card-link">
                      {card.cta || 'Email us'} <ArrowRight size={13} />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      ))}

      <section className="ip-bottom-cta">
        <div className="ip-bottom-bg" aria-hidden="true">
          <div className="ip-bottom-orb-1" />
          <div className="ip-bottom-orb-2" />
        </div>
        <div className="ip-bottom-inner">
          <Award size={32} className="ip-bottom-icon" />
          <h2>Ready to try RemoTeam?</h2>
          <p>Free for small teams, powerful for everyone.</p>
          <div className="ip-cta-row">
            <Link to="/register" className="ip-cta-primary">Open RemoTeam — Free <ArrowRight size={15} /></Link>
          </div>
        </div>
      </section>
    </div>
  );
}

const ipStyles = `
  .ip-root { min-height: 100vh; background: var(--bg); }

  .ip-hero {
    position: relative; overflow: hidden;
    padding: 20px clamp(20px,4vw,40px) 0;
    border-bottom: 1px solid var(--border);
  }
  .ip-hero-bg { display: none; }

  .ip-hero-content { width: 100%; max-width: 760px; margin: 0 auto; text-align: center; }
  .ip-title { font-size: clamp(32px,5vw,52px); font-weight: 900; letter-spacing: -0.04em; color: var(--text); margin: 0 0 8px; line-height: 1.08; }
  .ip-tagline { font-size: clamp(15px,1.6vw,18px); font-weight: 500; color: var(--text2); margin: 0 0 20px; }
  .ip-desc { font-size: 15px; color: var(--text3); line-height: 1.6; margin: 0 auto 24px; max-width: 600px; }

  .ip-section { padding: clamp(32px,4vh,48px) clamp(20px,4vw,40px); }
  .ip-section-alt { background: var(--bg2); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
  .ip-section-inner { max-width: 100%; margin: 0 auto; }

  .ip-cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 16px; }
  .ip-card { padding: 24px; background: var(--bg); border: 1px solid var(--border); border-radius: 10px; transition: background 0.15s, border-color 0.15s; }
  .ip-section-alt .ip-card { background: var(--bg2); }
  .ip-card:hover { background: var(--bg2); }
  .ip-card-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
  .ip-card-tag { font-size: 12px; font-weight: 700; color: #1976D2; letter-spacing: 0.01em; }
  .ip-card-date { font-size: 12px; color: var(--text3); }
  .ip-card-title { font-size: 17px; font-weight: 800; color: var(--text); margin: 0 0 6px; line-height: 1.3; }
  .ip-card-excerpt { font-size: 14px; color: var(--text2); line-height: 1.6; margin: 0; }
  .ip-card-link { display: inline-flex; align-items: center; gap: 5px; margin-top: 12px; font-size: 14px; font-weight: 700; color: #1976D2; text-decoration: none; transition: gap 0.15s; }
  .ip-card-link:hover { gap: 8px; }

  .ip-contact-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 8px; }
  .ip-contact-card { padding: 24px; border-radius: 8px; background: var(--bg2); border: 1px solid var(--border); text-align: center; transition: border-color 0.15s; }
  .ip-contact-card:hover { border-color: #1976D2; }
  .ip-contact-icon { color: #1976D2; margin-bottom: 8px; }
  .ip-contact-label { font-size: 11px; font-weight: 800; color: var(--text3); text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 4px; }
  .ip-contact-value { font-size: 14px; font-weight: 700; color: var(--text); text-decoration: none; display: block; }
  a.ip-contact-value:hover { color: #1976D2; }

  .ip-bottom-cta { position: relative; padding: clamp(40px,6vh,64px) clamp(20px,4vw,40px); text-align: center; overflow: hidden; background: #1565C0; }
  .ip-bottom-bg { display: none; }
  .ip-bottom-orb-1, .ip-bottom-orb-2 { display: none; }
  .ip-bottom-inner { position: relative; z-index: 1; max-width: 640px; margin: 0 auto; }
  .ip-bottom-icon { color: rgba(255,255,255,0.8); margin-bottom: 14px; }
  .ip-bottom-inner h2 { font-size: clamp(24px,3.5vw,36px); font-weight: 900; color: #fff; margin: 0 0 8px; letter-spacing: -0.03em; }
  .ip-bottom-inner p { font-size: 15px; color: rgba(255,255,255,0.8); line-height: 1.6; margin: 0 0 24px; }
  .ip-cta-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: center; }
  .ip-cta-primary { display: inline-flex; align-items: center; gap: 8px; padding: 12px 24px; border-radius: 4px; background: #fff; color: #1565C0; font-size: 14px; font-weight: 800; text-decoration: none; transition: all 0.15s; border: none; }
  .ip-cta-primary:hover { background: rgba(255,255,255,0.9); }
  .ip-cta-secondary { display: inline-flex; align-items: center; gap: 8px; padding: 11px 24px; border-radius: 4px; background: transparent; border: 1px solid rgba(255,255,255,0.5); color: #fff; font-size: 14px; font-weight: 700; text-decoration: none; transition: all 0.15s; }
  .ip-cta-secondary:hover { border-color: #fff; background: rgba(255,255,255,0.08); }

  @media (max-width: 600px) {
    .ip-cards-grid { grid-template-columns: 1fr; }
    .ip-contact-grid { grid-template-columns: repeat(2, 1fr); }
    .ip-cta-row { flex-direction: column; width: 100%; }
    .ip-cta-primary, .ip-cta-secondary { width: 100%; justify-content: center; }
  }
`;
