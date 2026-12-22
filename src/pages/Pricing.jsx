import { Link } from 'react-router-dom';
import { Check, ArrowRight, Shield, Users, Zap, Globe, Sparkles, Award, HelpCircle } from 'lucide-react';
import { MARKETING_SHARED_STYLES } from '../styles/marketingShared';

// Paid plans are not on sale yet: there is no billing in RemoTeam, and every
// workspace can use every tool for free. The plans below are the prices we
// plan to charge. Keep the lists honest: only name features that exist.
const PLANS = [
  {
    name: 'Free',
    price: '$0',
    period: 'forever',
    desc: 'For small teams getting started with remote collaboration.',
    highlight: false,
    features: [
      'Up to 10 team members',
      'Unlimited projects & tasks',
      'Team chat with channels & direct messages',
      '5 GB file storage',
      'Basic analytics & reports',
      'Calendar & deadlines',
      'Wiki & knowledge base',
      'Works on phones and computers',
      'Email support',
    ],
    cta: 'Get Started Free',
    ctaLink: '/register',
  },
  {
    name: 'Pro',
    price: '$12',
    period: 'per user / month',
    desc: 'For growing teams that need more tools and connected apps.',
    highlight: true,
    badge: 'Best for growing teams',
    features: [
      'Everything in Free, plus:',
      'Unlimited team members',
      '100 GB file storage',
      'Video calls with screen sharing',
      'RemoTeam AI assistant',
      'Automations & workflows',
      'Time tracking',
      'Goals & key results',
      'Advanced analytics',
      'Connected apps: Slack, GitHub, Notion, Google Drive, email & webhooks',
      'Priority email support',
    ],
    cta: 'Start Free',
    ctaLink: '/register',
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: 'tailored to your team',
    desc: 'For larger organizations that want help getting set up.',
    highlight: false,
    features: [
      'Everything in Pro, plus:',
      'Unlimited storage',
      'Help setting up and training your team',
      'Help connecting RemoTeam to your other tools',
      'Priority support',
    ],
    cta: 'Contact Us',
    ctaLink: 'mailto:dieumercin21@gmail.com',
  },
];

const COMPARISON = [
  { feature: 'Team members', free: 'Up to 10', pro: 'Unlimited', enterprise: 'Unlimited' },
  { feature: 'Projects & tasks', free: 'Unlimited', pro: 'Unlimited', enterprise: 'Unlimited' },
  { feature: 'File storage', free: '5 GB', pro: '100 GB', enterprise: 'Unlimited' },
  { feature: 'Team chat', free: true, pro: true, enterprise: true },
  { feature: 'Video calls', free: 'One-to-one', pro: 'Small groups', enterprise: 'Small groups' },
  { feature: 'AI assistant', free: false, pro: true, enterprise: true },
  { feature: 'Automations', free: false, pro: true, enterprise: true },
  { feature: 'Time tracking', free: false, pro: true, enterprise: true },
  { feature: 'Connected apps', free: 'Email & webhooks', pro: 'All 6', enterprise: 'All 6, plus setup help' },
  { feature: 'Analytics', free: 'Basic', pro: 'Advanced', enterprise: 'Advanced' },
  { feature: 'Support', free: 'Email', pro: 'Priority email', enterprise: 'Priority, plus setup help' },
];

const FAQ = [
  { q: 'Can I use RemoTeam for free?', a: 'Yes. Create a workspace, invite your team and use every tool. No card is needed.' },
  { q: 'When do paid plans start?', a: 'Paid plans are not on sale yet, so nobody is charged today. The prices on this page are what we plan to charge later.' },
  { q: 'How do I pay?', a: 'There is nothing to pay yet, and RemoTeam never asks for card details.' },
  { q: 'Do schools, nonprofits or startups get special pricing?', a: 'Paid plans are not on sale yet. For questions about pricing for your organization, write to dieumercin21@gmail.com.' },
  { q: 'Can I change plans later?', a: 'Yes. When paid plans start, you will be able to move between plans at any time.' },
  { q: 'Is my data safe?', a: 'Each workspace is private to its members, and roles decide who can change what. See the Security & Privacy section of the docs for details.' },
];

export default function Pricing() {
  return (
    <div className="pr-root">
      <style>{MARKETING_SHARED_STYLES + prStyles}</style>

      <section className="pr-hero">
        <div className="pr-hero-bg" aria-hidden="true">
          <div className="pr-orb pr-orb-1" />
          <div className="pr-orb pr-orb-2" />
          <div className="pr-hero-grid" />
        </div>
        <div className="pr-hero-content">
          <div className="fp-eyebrow" style={{ justifyContent: 'center' }}>The Right Plan for Every Team</div>
          <h1 className="pr-hero-title">Flexible plans. <span className="pr-gradient-text">Powerful collaboration.</span></h1>
          <p className="pr-hero-sub">Whether you're just getting started or managing a growing organization, RemoTeam gives you the tools to collaborate, manage projects, and achieve more — with pricing that works for you.</p>
          <p className="pr-note" data-pricing-note role="note">
            <Sparkles size={15} aria-hidden="true" />
            Paid plans are not on sale yet. Every workspace can use every tool for free today; the prices below are what we plan to charge.
          </p>
        </div>
      </section>

      <section className="pr-plans">
        <div className="pr-plans-inner">
          {PLANS.map((plan, i) => (
            <div key={i} className={`pr-plan-card${plan.highlight ? ' pr-plan-highlight' : ''}`}>
              {plan.badge && <div className="pr-plan-badge">{plan.badge}</div>}
              <h3 className="pr-plan-name">{plan.name}</h3>
              <div className="pr-plan-price">
                <span className="pr-price-amount">{plan.price}</span>
                <span className="pr-price-period">{plan.period}</span>
              </div>
              <p className="pr-plan-desc">{plan.desc}</p>
              {plan.ctaLink.startsWith('mailto:') ? (
                <a href={plan.ctaLink} className={`pr-plan-cta${plan.highlight ? ' pr-plan-cta-primary' : ''}`}>
                  {plan.cta} <ArrowRight size={15} />
                </a>
              ) : (
                <Link to={plan.ctaLink} className={`pr-plan-cta${plan.highlight ? ' pr-plan-cta-primary' : ''}`}>
                  {plan.cta} <ArrowRight size={15} />
                </Link>
              )}
              <ul className="pr-plan-features">
                {plan.features.map((f, j) => (
                  <li key={j}>
                    {f.includes('Everything in') ? <Zap size={14} className="pr-feat-zap" /> : <Check size={14} className="pr-feat-check" />}
                    <span className={f.includes('Everything in') ? 'pr-feat-highlight' : ''}>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="pr-comparison">
        <div className="pr-comp-inner">
          <div className="dash-heading-wrap">
            <h2 className="dash-heading"><span className="dash-line" />Detailed plan comparison<span className="dash-line" /></h2>
          </div>
          <div className="pr-table-wrap">
            <table className="pr-table">
              <thead>
                <tr>
                  <th>Feature</th>
                  <th>Free</th>
                  <th className="pr-th-highlight">Pro</th>
                  <th>Enterprise</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row, i) => (
                  <tr key={i}>
                    <td className="pr-td-feature">{row.feature}</td>
                    {['free', 'pro', 'enterprise'].map(plan => (
                      <td key={plan} className={plan === 'pro' ? 'pr-td-highlight' : ''}>
                        {row[plan] === true ? <Check size={16} className="pr-table-check" /> :
                         row[plan] === false ? <span className="pr-table-dash">—</span> :
                         <span className="pr-table-val">{row[plan]}</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="pr-faq">
        <div className="pr-faq-inner">
          <div className="dash-heading-wrap">
            <h2 className="dash-heading"><span className="dash-line" />Pricing FAQ<span className="dash-line" /></h2>
          </div>
          <div className="pr-faq-grid">
            {FAQ.map((item, i) => (
              <div key={i} className="pr-faq-card">
                <h4 className="pr-faq-q"><HelpCircle size={16} /> {item.q}</h4>
                <p className="pr-faq-a">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="pr-bottom-cta">
        <div className="pr-bottom-inner">
          <Award size={36} className="pr-bottom-icon" />
          <h2>Start building with RemoTeam today</h2>
          <p>Free to start. No card needed.</p>
          <div className="pr-cta-row">
            <Link to="/register" className="pr-cta-primary">Open RemoTeam — It's Free <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>
    </div>
  );
}

const prStyles = `
  .pr-root { min-height: 100vh; background: var(--bg); }

  .pr-hero {
    position: relative; overflow: hidden;
    padding: 0 clamp(16px,4vw,24px) 20px;
    text-align: center;
  }
  .pr-hero-bg { display: none; }

  .pr-hero-content { position: relative; z-index: 1; width: 100%; max-width: 700px; margin: 0 auto; text-align: center; }
  .pr-hero-title { font-size: clamp(28px,4.2vw,42px); font-weight: 800; letter-spacing: -0.02em; color: var(--text); margin: 0 0 14px; line-height: 1.15; }
  .pr-gradient-text { color: #1565C0; }
  .pr-hero-sub { font-size: clamp(15px,1.5vw,17px); color: var(--text2); line-height: 1.7; margin: 0; }
  .pr-note { display: inline-flex; align-items: flex-start; gap: 8px; margin: 20px auto 0; padding: 10px 16px; max-width: 640px; border-radius: 10px; border: 1px solid rgba(25,118,210,0.35); background: rgba(25,118,210,0.08); color: var(--text); font-size: 14px; line-height: 1.55; text-align: left; }
  .pr-note svg { color: #1976D2; flex-shrink: 0; margin-top: 2px; }

  .pr-plans { padding: clamp(40px,6vh,72px) clamp(16px,4vw,24px); }
  .pr-plans-inner { max-width: 100%; margin: 0 auto; display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; align-items: start; }
  .pr-plan-card { position: relative; padding: 32px 28px; border-radius: 10px; background: var(--bg2); border: 1px solid var(--border); transition: border-color 0.15s; }
  .pr-plan-highlight { border-color: #1565C0; border-width: 2px; background: var(--bg); }
  .pr-plan-badge { position: absolute; top: -12px; left: 50%; transform: translateX(-50%); padding: 5px 16px; border-radius: 4px; background: #1565C0; color: #fff; font-size: 11px; font-weight: 800; letter-spacing: 0.04em; white-space: nowrap; }
  .pr-plan-name { font-size: 20px; font-weight: 800; color: var(--text); margin: 0 0 8px; }
  .pr-plan-price { margin-bottom: 6px; }
  .pr-price-amount { font-size: 36px; font-weight: 800; color: var(--text); letter-spacing: -0.02em; }
  .pr-price-period { font-size: 13px; color: var(--text3); font-weight: 600; margin-left: 4px; }
  .pr-plan-desc { font-size: 13.5px; color: var(--text2); line-height: 1.6; margin: 0 0 20px; }
  .pr-plan-cta { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; padding: 11px; border-radius: 6px; background: var(--bg3); border: 1px solid var(--border); color: var(--text); font-size: 14px; font-weight: 700; text-decoration: none; font-family: inherit; transition: all 0.15s; margin-bottom: 24px; }
  .pr-plan-cta:hover { border-color: #1565C0; color: #1565C0; }
  .pr-plan-cta-primary { background: #1565C0 !important; color: #fff !important; border-color: #1565C0 !important; }
  .pr-plan-cta-primary:hover { background: #0d47a1 !important; }
  .pr-plan-features { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
  .pr-plan-features li { display: flex; align-items: flex-start; gap: 10px; font-size: 13.5px; color: var(--text2); line-height: 1.5; }
  .pr-feat-check { color: #1976D2; flex-shrink: 0; margin-top: 2px; }
  .pr-feat-zap { color: #1976D2; flex-shrink: 0; margin-top: 2px; }
  .pr-feat-highlight { font-weight: 700; color: #1976D2; }

  .pr-comparison { padding: clamp(36px,5vh,56px) clamp(16px,4vw,24px); background: var(--bg2); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
  .pr-comp-inner { max-width: 100%; margin: 0 auto; }
  .pr-table-wrap { overflow-x: auto; border-radius: 16px; border: 1px solid var(--border); }
  .pr-table { width: 100%; border-collapse: collapse; font-size: 14px; }
  .pr-table th { padding: 16px 20px; text-align: center; font-weight: 800; font-size: 15px; color: var(--text); background: var(--bg); border-bottom: 2px solid var(--border); }
  .pr-table th:first-child { text-align: left; }
  .pr-th-highlight { color: #1976D2 !important; background: rgba(25,118,210,0.04) !important; }
  .pr-table td { padding: 14px 20px; text-align: center; border-bottom: 1px solid var(--border); color: var(--text2); }
  .pr-table tr:last-child td { border-bottom: none; }
  .pr-td-feature { text-align: left; font-weight: 600; color: var(--text); }
  .pr-td-highlight { background: rgba(25,118,210,0.02); }
  .pr-table-check { color: #1976D2; }
  .pr-table-dash { color: var(--text3); font-size: 16px; }
  .pr-table-val { font-weight: 600; }

  .pr-faq { padding: clamp(36px,5vh,56px) clamp(16px,4vw,24px); }
  .pr-faq-inner { max-width: 100%; margin: 0 auto; }
  .pr-faq-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; }
  .pr-faq-card { padding: 22px; border-radius: 16px; background: var(--bg2); border: 1px solid var(--border); transition: border-color 0.2s; }
  .pr-faq-card:hover { border-color: rgba(25,118,210,0.2); }
  .pr-faq-q { display: flex; align-items: center; gap: 8px; font-size: 14.5px; font-weight: 800; color: var(--text); margin: 0 0 8px; }
  .pr-faq-q svg { color: #1976D2; flex-shrink: 0; }
  .pr-faq-a { font-size: 13.5px; color: var(--text2); line-height: 1.7; margin: 0; }

  .pr-bottom-cta { position: relative; padding: clamp(40px,6vh,64px) clamp(20px,4vw,40px); text-align: center; background: #1565C0; }
  .pr-bottom-inner { max-width: 640px; margin: 0 auto; }
  .pr-bottom-icon { color: rgba(255,255,255,0.8); margin-bottom: 16px; }
  .pr-bottom-inner h2 { font-size: clamp(24px,3.5vw,36px); font-weight: 900; color: #fff; margin: 0 0 10px; letter-spacing: -0.03em; }
  .pr-bottom-inner p { font-size: 15px; color: rgba(255,255,255,0.8); line-height: 1.6; margin: 0 0 28px; }
  .pr-cta-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: center; }
  .pr-cta-primary { display: inline-flex; align-items: center; gap: 8px; padding: 12px 24px; border-radius: 4px; background: #fff; color: #1565C0; font-size: 14px; font-weight: 800; text-decoration: none; font-family: inherit; transition: all 0.15s; }
  .pr-cta-primary:hover { background: rgba(255,255,255,0.9); }
  .pr-cta-secondary { display: inline-flex; align-items: center; gap: 8px; padding: 11px 24px; border-radius: 4px; background: transparent; border: 1px solid rgba(255,255,255,0.5); color: #fff; font-size: 14px; font-weight: 700; text-decoration: none; font-family: inherit; transition: all 0.15s; }
  .pr-cta-secondary:hover { border-color: #fff; background: rgba(255,255,255,0.08); }

  @media (max-width: 900px) {
    .pr-plans-inner { grid-template-columns: 1fr; max-width: 420px; }
  }
  @media (max-width: 600px) {
    .pr-table { font-size: 12px; }
    .pr-table th, .pr-table td { padding: 10px 12px; }
    .pr-faq-grid { grid-template-columns: 1fr; }
    .pr-cta-row { flex-direction: column; width: 100%; }
    .pr-cta-primary, .pr-cta-secondary { width: 100%; justify-content: center; }
  }
`;
