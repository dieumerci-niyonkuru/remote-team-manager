import { Link } from 'react-router-dom';
import { Check, ArrowRight, Play, Star, Shield, Users, Zap, Globe, Sparkles, Award, HelpCircle } from 'lucide-react';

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
      'Team chat with channels & DMs',
      '5 GB file storage',
      'Basic analytics & reports',
      'Calendar & scheduling',
      'Wiki & knowledge base',
      'Mobile-responsive access',
      'Community support',
    ],
    cta: 'Get Started Free',
    ctaLink: '/register',
  },
  {
    name: 'Pro',
    price: '$12',
    period: 'per user / month',
    desc: 'For growing teams that need advanced tools and integrations.',
    highlight: true,
    badge: 'Most Popular',
    features: [
      'Everything in Free, plus:',
      'Unlimited team members',
      '100 GB file storage',
      'HD video meetings & recording',
      'AI Assistant with smart insights',
      'Workflow automation builder',
      'Time tracking & timesheets',
      'OKR & goal tracking',
      'Advanced analytics & dashboards',
      '50+ integrations (Slack, Google, GitHub)',
      'Priority email support',
      'Custom branding',
    ],
    cta: 'Start 14-Day Free Trial',
    ctaLink: '/register',
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: 'tailored to your team',
    desc: 'For large organizations needing enterprise security and scale.',
    highlight: false,
    features: [
      'Everything in Pro, plus:',
      'Unlimited storage',
      'SSO (SAML 2.0 & OAuth 2.0)',
      'Advanced role-based access control',
      'Audit logs & compliance tools',
      'SLA monitoring & guarantees',
      'Dedicated account manager',
      'Custom onboarding & training',
      'API access & custom integrations',
      '99.99% uptime SLA',
      '24/7 priority support',
      'Data residency options',
    ],
    cta: 'Contact Sales',
    ctaLink: 'mailto:dieumercin21@gmail.com',
  },
];

const COMPARISON = [
  { feature: 'Team members', free: 'Up to 10', pro: 'Unlimited', enterprise: 'Unlimited' },
  { feature: 'Projects & tasks', free: 'Unlimited', pro: 'Unlimited', enterprise: 'Unlimited' },
  { feature: 'File storage', free: '5 GB', pro: '100 GB', enterprise: 'Unlimited' },
  { feature: 'Team chat', free: true, pro: true, enterprise: true },
  { feature: 'Video meetings', free: '1:1 only', pro: 'Up to 100', enterprise: 'Up to 500' },
  { feature: 'AI Assistant', free: false, pro: true, enterprise: true },
  { feature: 'Automations', free: false, pro: true, enterprise: true },
  { feature: 'Time tracking', free: false, pro: true, enterprise: true },
  { feature: 'Integrations', free: '5 basic', pro: '50+', enterprise: 'Unlimited + API' },
  { feature: 'Analytics', free: 'Basic', pro: 'Advanced', enterprise: 'Custom dashboards' },
  { feature: 'SSO & SAML', free: false, pro: false, enterprise: true },
  { feature: 'Audit logs', free: false, pro: false, enterprise: true },
  { feature: 'Support', free: 'Community', pro: 'Priority email', enterprise: '24/7 dedicated' },
  { feature: 'SLA guarantee', free: false, pro: '99.9%', enterprise: '99.99%' },
  { feature: 'Custom branding', free: false, pro: true, enterprise: true },
];

const FAQ = [
  { q: 'Can I switch plans anytime?', a: 'Yes. Upgrade or downgrade at any time. When upgrading, you get immediate access to new features. When downgrading, you keep your current plan until the end of the billing period.' },
  { q: 'Is there a free trial for paid plans?', a: 'Yes! Both Pro and Enterprise plans include a 14-day free trial with full access to all features. No credit card required to start.' },
  { q: 'What payment methods do you accept?', a: 'We accept all major credit cards (Visa, Mastercard, Amex) via Stripe. Enterprise customers can also pay via bank transfer or purchase order.' },
  { q: 'Do you offer discounts for annual billing?', a: 'Yes. Annual plans are 20% cheaper than monthly billing. That means Pro is just $9.60/user/month when billed annually.' },
  { q: 'What happens when my trial ends?', a: 'You\'ll be automatically moved to the Free plan — no charge. All your data stays safe. Upgrade whenever you\'re ready.' },
  { q: 'Do nonprofits or startups get special pricing?', a: 'Yes! We offer 50% off for nonprofits and qualifying early-stage startups. Contact us at dieumercin21@gmail.com to apply.' },
];

export default function Pricing() {
  return (
    <div className="pr-root">
      <style>{prStyles}</style>

      <section className="pr-hero">
        <div className="pr-hero-bg" aria-hidden="true">
          <div className="pr-orb pr-orb-1" />
          <div className="pr-orb pr-orb-2" />
          <div className="pr-hero-grid" />
        </div>
        <div className="pr-hero-content">
          <div className="pr-badge"><Star size={12} /> Simple, Transparent Pricing</div>
          <h1 className="pr-hero-title">Plans that grow <span className="pr-gradient-text">with your team</span></h1>
          <p className="pr-hero-sub">Start free, scale when you're ready. No hidden fees, no surprises. Every plan includes unlimited projects and tasks.</p>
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
          <h2 className="pr-section-title">Detailed plan comparison</h2>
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
          <h2 className="pr-section-title">Pricing FAQ</h2>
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
          <p>Free forever for small teams. No credit card required.</p>
          <div className="pr-cta-row">
            <Link to="/register" className="pr-cta-primary">Open RemoTeam — It's Free <ArrowRight size={16} /></Link>
            <Link to="/login?demo=1" className="pr-cta-secondary"><Play size={14} fill="#1976D2" /> Try Demo</Link>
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
    text-align: left;
  }
  .pr-hero-bg { display: none; }

  .pr-hero-content { position: relative; z-index: 1; width: 100%; margin: 0; text-align: left; }
  .pr-badge { display: inline-flex; align-items: center; gap: 6px; padding: 7px 16px; border-radius: 50px; background: rgba(25,118,210,0.08); border: 1px solid rgba(25,118,210,0.15); color: #1976D2; font-size: 12px; font-weight: 700; margin-bottom: 20px; }
  .pr-hero-title { font-size: clamp(32px,5vw,50px); font-weight: 900; letter-spacing: -0.04em; color: var(--text); margin: 0 0 14px; line-height: 1.1; }
  .pr-gradient-text { background: linear-gradient(135deg,#1976D2,#42A5F5); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
  .pr-hero-sub { font-size: clamp(15px,1.5vw,17px); color: var(--text2); line-height: 1.7; margin: 0; max-width: 700px; }

  .pr-plans { padding: clamp(40px,6vh,72px) clamp(16px,4vw,24px); }
  .pr-plans-inner { max-width: 100%; margin: 0 auto; display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; align-items: start; }
  .pr-plan-card { position: relative; padding: 32px 28px; border-radius: 20px; background: var(--bg2); border: 1.5px solid var(--border); transition: all 0.3s; }
  .pr-plan-highlight { border-color: rgba(25,118,210,0.4); box-shadow: 0 8px 40px rgba(25,118,210,0.1); background: var(--bg); }
  .pr-plan-badge { position: absolute; top: -12px; left: 50%; transform: translateX(-50%); padding: 5px 16px; border-radius: 50px; background: linear-gradient(135deg,#1976D2,#2196F3); color: #fff; font-size: 11px; font-weight: 800; letter-spacing: 0.04em; white-space: nowrap; }
  .pr-plan-name { font-size: 20px; font-weight: 900; color: var(--text); margin: 0 0 8px; }
  .pr-plan-price { margin-bottom: 6px; }
  .pr-price-amount { font-size: 40px; font-weight: 900; color: var(--text); letter-spacing: -0.03em; }
  .pr-price-period { font-size: 13px; color: var(--text3); font-weight: 600; margin-left: 4px; }
  .pr-plan-desc { font-size: 13.5px; color: var(--text2); line-height: 1.6; margin: 0 0 20px; }
  .pr-plan-cta { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; padding: 13px; border-radius: 12px; background: var(--bg3); border: 1.5px solid var(--border); color: var(--text); font-size: 14px; font-weight: 800; text-decoration: none; font-family: inherit; transition: all 0.2s; margin-bottom: 24px; }
  .pr-plan-cta:hover { border-color: #1976D2; color: #1976D2; }
  .pr-plan-cta-primary { background: linear-gradient(135deg,#1976D2,#2196F3) !important; color: #fff !important; border-color: transparent !important; box-shadow: 0 6px 20px rgba(25,118,210,0.3); }
  .pr-plan-cta-primary:hover { transform: translateY(-2px); box-shadow: 0 10px 28px rgba(25,118,210,0.4); }
  .pr-plan-features { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
  .pr-plan-features li { display: flex; align-items: flex-start; gap: 10px; font-size: 13.5px; color: var(--text2); line-height: 1.5; }
  .pr-feat-check { color: #1976D2; flex-shrink: 0; margin-top: 2px; }
  .pr-feat-zap { color: #1976D2; flex-shrink: 0; margin-top: 2px; }
  .pr-feat-highlight { font-weight: 700; color: #1976D2; }

  .pr-comparison { padding: clamp(36px,5vh,56px) clamp(16px,4vw,24px); background: var(--bg2); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
  .pr-comp-inner { max-width: 100%; margin: 0 auto; }
  .pr-section-title { font-size: clamp(22px,3vw,32px); font-weight: 900; color: var(--text); text-align: center; margin: 0 0 36px; letter-spacing: -0.02em; }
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

  .pr-bottom-cta { position: relative; padding: clamp(40px,6vh,64px) clamp(16px,4vw,24px); text-align: center; border-top: 1px solid var(--border); }
  .pr-bottom-inner { max-width: 800px; margin: 0 auto; }
  .pr-bottom-icon { color: #1976D2; margin-bottom: 16px; }
  .pr-bottom-inner h2 { font-size: clamp(24px,3.5vw,34px); font-weight: 900; color: var(--text); margin: 0 0 10px; letter-spacing: -0.03em; }
  .pr-bottom-inner p { font-size: 15px; color: var(--text2); line-height: 1.6; margin: 0 0 28px; }
  .pr-cta-row { display: flex; align-items: center; gap: 12px; justify-content: center; flex-wrap: wrap; }
  .pr-cta-primary { display: inline-flex; align-items: center; gap: 8px; padding: 15px 30px; border-radius: 14px; background: linear-gradient(135deg,#1976D2,#2196F3); color: #fff; font-size: 15px; font-weight: 800; text-decoration: none; font-family: inherit; box-shadow: 0 8px 28px rgba(25,118,210,0.3); transition: all 0.25s; }
  .pr-cta-primary:hover { transform: translateY(-2px); box-shadow: 0 14px 36px rgba(25,118,210,0.4); }
  .pr-cta-secondary { display: inline-flex; align-items: center; gap: 8px; padding: 14px 26px; border-radius: 14px; background: var(--bg2); border: 1.5px solid var(--border); color: #1976D2; font-size: 15px; font-weight: 700; text-decoration: none; font-family: inherit; transition: all 0.25s; }
  .pr-cta-secondary:hover { border-color: #1976D2; background: rgba(25,118,210,0.06); }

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
