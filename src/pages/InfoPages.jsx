import { Link, useLocation } from 'react-router-dom';
import { MARKETING_SHARED_STYLES } from '../styles/marketingShared';
import {
  ArrowRight, Newspaper, Users, Briefcase, Mail, Phone,
  MapPin, Image, Palette, PenTool, Code, Heart, Shield, Globe,
  Star, Award, Building, BookOpen, Zap, ExternalLink, MessageSquare,
  Sparkles, Eye, Lock, Server, CheckCircle, Cpu, Accessibility,
  Monitor, Layers, FileText, TrendingUp, Target, Clock
} from 'lucide-react';

const PAGE_DATA = {
  '/blog': {
    icon: Newspaper,
    title: 'Blog',
    tagline: 'Insights for modern remote teams',
    desc: 'Tips, best practices, and thought leadership on remote work, team collaboration, and productivity.',
    sections: [
      {
        heading: 'Latest from the Blog',
        cards: [
          { title: 'The Future of Remote Work in 2026', excerpt: 'How hybrid and fully distributed teams are reshaping the workplace. We explore the latest trends and what they mean for your team.', tag: 'Remote Work', date: 'Dec 2026' },
          { title: '5 Ways to Boost Team Productivity', excerpt: 'Simple, actionable strategies that help remote teams stay focused and deliver consistently — without burnout.', tag: 'Productivity', date: 'Nov 2026' },
          { title: 'Building Culture in Distributed Teams', excerpt: 'Culture doesn\'t have to be lost when your team goes remote. Here\'s how the best teams keep it alive.', tag: 'Culture', date: 'Nov 2026' },
          { title: 'Async Communication: The Complete Guide', excerpt: 'Master async workflows so your team can collaborate across time zones without anyone falling behind.', tag: 'Communication', date: 'Oct 2026' },
          { title: 'OKRs for Remote Teams', excerpt: 'How to set, track, and hit goals when everyone is working from different locations.', tag: 'Goals', date: 'Oct 2026' },
          { title: 'Security Best Practices for Remote Teams', excerpt: 'Keep your data safe while enabling flexible work. Essential security practices every remote team needs.', tag: 'Security', date: 'Sep 2026' },
        ],
      },
    ],
  },
  '/engineering-blog': {
    icon: Code,
    title: 'Engineering Blog',
    tagline: 'Behind the code at RemoTeam',
    desc: 'Deep dives into our architecture, technology choices, and engineering culture.',
    sections: [
      {
        heading: 'Engineering Articles',
        cards: [
          { title: 'Scaling Real-Time Collaboration to Millions', excerpt: 'How we built our WebSocket infrastructure to handle millions of concurrent connections for real-time messaging and presence.', tag: 'Infrastructure', date: 'Dec 2026' },
          { title: 'Our Journey to End-to-End Encryption', excerpt: 'Implementing E2E encryption for messages and files while maintaining searchability — the tradeoffs and solutions.', tag: 'Security', date: 'Nov 2026' },
          { title: 'Building an AI Assistant That Understands Context', excerpt: 'How RemoTeam\'s AI assistant uses conversation context, project data, and team patterns to provide relevant suggestions.', tag: 'AI/ML', date: 'Nov 2026' },
          { title: 'Migrating to Edge-First Architecture', excerpt: 'Moving our API layer closer to users with edge functions — 60% latency reduction across all regions.', tag: 'Architecture', date: 'Oct 2026' },
          { title: 'React Performance at Scale', excerpt: 'The techniques we use to keep our React app responsive with thousands of components and real-time updates.', tag: 'Frontend', date: 'Oct 2026' },
          { title: 'Automated Testing Strategy for Real-Time Apps', excerpt: 'How we test WebSocket connections, concurrent edits, and real-time sync without flaky tests.', tag: 'Testing', date: 'Sep 2026' },
        ],
      },
    ],
  },
  '/design-blog': {
    icon: PenTool,
    title: 'Design Blog',
    tagline: 'Designing for distributed teams',
    desc: 'Stories about our design process, user research, and the decisions behind RemoTeam\'s experience.',
    sections: [
      {
        heading: 'Design Articles',
        cards: [
          { title: 'Designing for Dark Mode', excerpt: 'Our approach to building a dark theme that works across every component while maintaining readability and brand consistency.', tag: 'Visual Design', date: 'Dec 2026' },
          { title: 'User Research with Remote Teams', excerpt: 'How we conduct user research with distributed participants and turn insights into product improvements.', tag: 'Research', date: 'Nov 2026' },
          { title: 'Accessible by Default', excerpt: 'Our commitment to making every feature accessible — from keyboard navigation to screen reader support.', tag: 'Accessibility', date: 'Nov 2026' },
          { title: 'The RemoTeam Design System', excerpt: 'Building a scalable design system that keeps 60+ features visually consistent while allowing rapid iteration.', tag: 'Design System', date: 'Oct 2026' },
          { title: 'Designing Real-Time Collaboration UX', excerpt: 'Challenges and patterns for showing presence, cursors, and live edits without overwhelming the user.', tag: 'UX', date: 'Oct 2026' },
          { title: 'Mobile-First for Desktop Workers', excerpt: 'Why we design mobile-first even though most users are on desktop — and how it makes everything better.', tag: 'Mobile', date: 'Sep 2026' },
        ],
      },
    ],
  },
  '/community': {
    icon: Users,
    title: 'Community',
    tagline: 'Connect, learn, and grow together',
    desc: 'Join thousands of remote work professionals sharing tips, templates, and best practices.',
    sections: [
      {
        heading: 'Community Highlights',
        cards: [
          { title: 'RemoTeam Community Forum', excerpt: 'Ask questions, share your setups, and learn from other remote teams using RemoTeam. 10,000+ active members.', tag: 'Forum', link: true },
          { title: 'Monthly Community Calls', excerpt: 'Join our monthly video calls where we share product updates, roadmap previews, and answer your questions live.', tag: 'Events', link: true },
          { title: 'Templates Library', excerpt: 'Community-contributed project templates, workflow automations, and wiki templates to get your team started fast.', tag: 'Templates', link: true },
          { title: 'Ambassadors Program', excerpt: 'Become a RemoTeam ambassador and help shape the future of remote collaboration. Get early access and exclusive perks.', tag: 'Program', link: true },
          { title: 'Open Source Contributions', excerpt: 'RemoTeam integrations and plugins are open source. Contribute on GitHub and help the ecosystem grow.', tag: 'Open Source', link: true },
          { title: 'Remote Work Meetups', excerpt: 'Find or organize local meetups for remote workers in your city. Connect with nearby RemoTeam users.', tag: 'Meetups', link: true },
        ],
      },
    ],
  },
  '/customer-stories': {
    icon: Star,
    title: 'Customer Stories',
    tagline: 'Real teams, real results',
    desc: 'See how teams around the world use RemoTeam to collaborate, ship faster, and stay connected.',
    sections: [
      {
        heading: 'Featured Stories',
        cards: [
          { title: 'How TechVentures Cut Meeting Time by 40%', excerpt: 'A 200-person engineering team replaced daily standups with RemoTeam\'s async updates and AI summaries.', tag: 'Engineering', date: 'Dec 2026' },
          { title: 'Scaling a Remote Agency from 5 to 100', excerpt: 'Creative agency Pixel & Prose grew 20x while staying fully remote, powered by RemoTeam\'s project tools.', tag: 'Agency', date: 'Nov 2026' },
          { title: 'Global Nonprofit Connects 30 Countries', excerpt: 'Aid Forward coordinates volunteers across 30 countries using RemoTeam\'s channels, tasks, and scheduling.', tag: 'Nonprofit', date: 'Nov 2026' },
          { title: 'Startup Ships 2x Faster with RemoTeam', excerpt: 'Early-stage startup LaunchPad switched from 5 tools to RemoTeam and doubled their shipping cadence.', tag: 'Startup', date: 'Oct 2026' },
          { title: 'University Goes Hybrid with RemoTeam', excerpt: 'State University\'s IT department manages 500 staff across campus and remote using RemoTeam\'s HR module.', tag: 'Education', date: 'Oct 2026' },
          { title: 'Healthcare Team Stays Compliant & Connected', excerpt: 'MedConnect uses RemoTeam\'s encrypted messaging and audit logs to collaborate while meeting HIPAA requirements.', tag: 'Healthcare', date: 'Sep 2026' },
        ],
      },
    ],
  },
  '/partner-program': {
    icon: Heart,
    title: 'Partner Program',
    tagline: 'Grow together with RemoTeam',
    desc: 'Join our partner ecosystem. Resell, integrate, or consult — and unlock revenue, resources, and support.',
    sections: [
      {
        heading: 'Partnership Tiers',
        cards: [
          { title: 'Referral Partner', excerpt: 'Refer customers and earn 20% recurring commission for every team that signs up through your link.', tag: 'Earn', link: true },
          { title: 'Technology Partner', excerpt: 'Build integrations between your product and RemoTeam. Access our API, dev support, and co-marketing.', tag: 'Integrate', link: true },
          { title: 'Solutions Partner', excerpt: 'Offer RemoTeam implementation, training, and consulting to your clients. Get certified and listed in our directory.', tag: 'Consult', link: true },
          { title: 'Reseller Partner', excerpt: 'Bundle RemoTeam with your services. Volume pricing, white-label options, and dedicated account support.', tag: 'Resell', link: true },
        ],
      },
    ],
  },
  '/news': {
    icon: Newspaper,
    title: 'News & Press',
    tagline: 'The latest from RemoTeam',
    desc: 'Company announcements, press releases, and coverage from around the web.',
    sections: [
      {
        heading: 'Recent News',
        cards: [
          { title: 'RemoTeam Launches AI-Powered Meeting Summaries', excerpt: 'Our new AI feature automatically summarizes video meetings and creates action items — available to all Pro and Enterprise users.', tag: 'Product', date: 'Dec 2026' },
          { title: 'RemoTeam Recognized as Top Remote Work Tool 2026', excerpt: 'Named in the top 10 remote work platforms by TechReview, scoring highest for all-in-one team collaboration.', tag: 'Award', date: 'Nov 2026' },
          { title: 'Series A: Building the Future of Remote Work', excerpt: 'We\'re excited to announce our next phase of growth, focused on AI, enterprise security, and global expansion.', tag: 'Company', date: 'Oct 2026' },
          { title: 'RemoTeam Hits 50,000 Teams Worldwide', excerpt: 'From startups to enterprises, 50,000 teams across 120 countries now rely on RemoTeam for daily collaboration.', tag: 'Milestone', date: 'Sep 2026' },
        ],
      },
    ],
  },
  '/media-kit': {
    icon: Image,
    title: 'Media Kit',
    tagline: 'RemoTeam brand assets for press & partners',
    desc: 'Download our logos, screenshots, brand guidelines, and executive bios for press coverage and partner materials.',
    sections: [
      {
        heading: 'Available Assets',
        cards: [
          { title: 'Logo Pack', excerpt: 'RemoTeam logo in SVG, PNG, and EPS formats. Includes dark, light, and monochrome variants.', tag: 'Download', link: true },
          { title: 'Product Screenshots', excerpt: 'High-resolution screenshots of key features — dashboard, chat, projects, analytics, and more.', tag: 'Download', link: true },
          { title: 'Brand Guidelines', excerpt: 'Color palette, typography, spacing, and usage guidelines for the RemoTeam brand identity.', tag: 'PDF', link: true },
          { title: 'Executive Bios & Photos', excerpt: 'Headshots and bios for RemoTeam leadership, ready for press releases and event materials.', tag: 'Download', link: true },
          { title: 'Company Fact Sheet', excerpt: 'Key facts, stats, and milestones about RemoTeam — ready for press kits and pitch decks.', tag: 'PDF', link: true },
          { title: 'Video Assets', excerpt: 'Product demo videos, explainer animations, and B-roll footage for media use.', tag: 'Video', link: true },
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
    tagline: 'Build the future of remote work',
    desc: 'Join a fully remote team that\'s changing how the world collaborates. We\'re hiring across engineering, design, and more.',
    sections: [
      {
        heading: 'Open Positions',
        cards: [
          { title: 'Senior Frontend Engineer', excerpt: 'Build real-time collaboration features with React, WebSockets, and cutting-edge web APIs. Fully remote.', tag: 'Engineering', link: true },
          { title: 'Backend Engineer', excerpt: 'Scale our API infrastructure to millions of users. Node.js, PostgreSQL, Redis, and distributed systems.', tag: 'Engineering', link: true },
          { title: 'Product Designer', excerpt: 'Design intuitive interfaces for complex collaboration workflows. Strong systems thinking required.', tag: 'Design', link: true },
          { title: 'Developer Advocate', excerpt: 'Help developers build on the RemoTeam platform. Create docs, tutorials, and community content.', tag: 'DevRel', link: true },
          { title: 'Customer Success Manager', excerpt: 'Help enterprise customers get the most from RemoTeam. Onboarding, training, and ongoing support.', tag: 'Customer Success', link: true },
          { title: 'Technical Writer', excerpt: 'Create clear, helpful documentation for users and developers. API docs, guides, and help articles.', tag: 'Content', link: true },
        ],
      },
      {
        heading: 'Why Join RemoTeam?',
        cards: [
          { title: '100% Remote', excerpt: 'Work from anywhere in the world. We\'re a distributed team across multiple time zones.', tag: 'Culture', link: true },
          { title: 'Competitive Compensation', excerpt: 'Market-rate salary, equity, health benefits, and a home office stipend for every team member.', tag: 'Benefits', link: true },
          { title: 'Growth & Learning', excerpt: 'Annual learning budget, conference attendance, and mentorship from experienced team leads.', tag: 'Growth', link: true },
          { title: 'Impact', excerpt: 'Your work directly shapes how millions of people collaborate remotely every day.', tag: 'Mission', link: true },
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
          { title: 'Roles and permissions', excerpt: 'Every member is an owner, manager, member or guest. Channels can be private, and announcement channels can be limited to admins.', tag: 'Permissions' },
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
    desc: 'RemoTeam is committed to making remote collaboration accessible to people of all abilities.',
    sections: [
      {
        heading: 'Our Commitments',
        cards: [
          { title: 'WCAG 2.1 AA Compliance', excerpt: 'We design and test against WCAG 2.1 AA standards. Regular audits ensure we maintain compliance across all features.', tag: 'Standard', link: true },
          { title: 'Keyboard Navigation', excerpt: 'Every feature is fully accessible via keyboard. Tab through interfaces, trigger actions, and navigate without a mouse.', tag: 'Input', link: true },
          { title: 'Screen Reader Support', excerpt: 'Semantic HTML, ARIA labels, and live regions ensure screen readers can convey all content and state changes.', tag: 'Assistive Tech', link: true },
          { title: 'High Contrast & Dark Mode', excerpt: 'All color combinations meet AA contrast ratios. Dark mode is a full alternative theme, not an afterthought.', tag: 'Visual', link: true },
          { title: 'Closed Captions', excerpt: 'Video meetings include AI-generated closed captions in real time. Transcripts are saved with meeting recordings.', tag: 'Audio', link: true },
          { title: 'Report a Barrier', excerpt: 'Found something that\'s not accessible? Contact us and our team will address it in the next release cycle.', tag: 'Feedback', link: true },
        ],
      },
    ],
  },
  '/solutions': {
    icon: Layers,
    title: 'Solutions',
    tagline: 'RemoTeam for every team',
    desc: 'From engineering to HR, from startups to enterprise — RemoTeam adapts to how your team works.',
    sections: [
      {
        heading: 'By Team',
        cards: [
          { title: 'Engineering Teams', excerpt: 'Sprint boards, code review integrations, CI/CD notifications, and Git-connected workflows.', tag: 'Engineering', to: '/projects' },
          { title: 'IT & Operations', excerpt: 'Service desk, ticketing, SLA tracking, and incident management for internal support teams.', tag: 'IT', to: '/service-desk' },
          { title: 'HR & People Ops', excerpt: 'Employee onboarding, PTO tracking, performance reviews, and org-wide announcements.', tag: 'HR', to: '/hr' },
          { title: 'Sales Teams', excerpt: 'CRM integration, deal tracking, client communication, and pipeline dashboards.', tag: 'Sales', to: '/clients' },
          { title: 'Marketing Teams', excerpt: 'Campaign management, content calendar, asset sharing, and cross-team collaboration.', tag: 'Marketing', to: '/tasks' },
          { title: 'Customer Service', excerpt: 'Ticket management, knowledge base, response templates, and team queue management.', tag: 'Support', to: '/service-desk' },
        ],
      },
      {
        heading: 'By Industry',
        cards: [
          { title: 'Technology', excerpt: 'Agile workflows, dev tool integrations, and scalable collaboration for tech companies of any size.', tag: 'Tech', to: '/projects' },
          { title: 'Financial Services', excerpt: 'Secure communication, compliance tools, and audit trails for regulated financial teams.', tag: 'Finance', to: '/invoices' },
          { title: 'Education', excerpt: 'Course management, student collaboration, grading tools, and virtual classroom support.', tag: 'Education', to: '/learning' },
          { title: 'Healthcare', excerpt: 'HIPAA-ready messaging, patient data protection, shift scheduling, and care team coordination.', tag: 'Healthcare', to: '/hr' },
        ],
      },
    ],
  },
};

const CONTACT_INFO = [
  { icon: Mail, label: 'Email', value: 'dieumercin21@gmail.com', href: 'mailto:dieumercin21@gmail.com' },
  { icon: Phone, label: 'Phone', value: '+250 793 516 483', href: 'tel:+250793516483' },
  { icon: MapPin, label: 'Location', value: 'Kigali, Rwanda', href: null },
  { icon: Globe, label: 'Website', value: 'remoteteam.com', href: '/' },
];

const CONTACT_CHANNELS = [
  { title: 'Sales Inquiries', desc: 'Want to learn how RemoTeam can help your team? Our sales team is ready to help.', action: 'Contact Sales', href: 'mailto:dieumercin21@gmail.com?subject=Sales Inquiry' },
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
                      Explore <ArrowRight size={13} />
                    </Link>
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

  .ip-cards-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 1px; background: var(--border); border: 1px solid var(--border); border-radius: 8px; overflow: hidden; }
  .ip-card { padding: 24px; background: var(--bg); transition: background 0.15s; }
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
