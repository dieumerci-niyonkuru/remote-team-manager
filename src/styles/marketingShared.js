// Shared visual language for public marketing pages (About, Pricing, Help, Docs),
// matching the flat-blue, left-aligned style used by the feature preview pages.
// Pages opt in by prepending this into their own `<style>{...}</style>` block.
export const MARKETING_SHARED_STYLES = `
  .fp-eyebrow {
    display: inline-flex; align-items: center; gap: 7px;
    color: #1565C0; font-size: 17px; font-weight: 800;
    letter-spacing: 0.01em; margin-bottom: 16px;
  }

  .fp-cta-row {
    display: flex; align-items: center; gap: 10px;
    flex-wrap: wrap; justify-content: flex-start;
  }
  .fp-cta-primary {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 11px 22px; border-radius: 6px;
    background: #1565C0; border: 1px solid #1565C0;
    color: #fff; font-size: 14px; font-weight: 700;
    text-decoration: none; font-family: inherit;
    transition: background 0.15s;
  }
  .fp-cta-primary:hover { background: #0d47a1; }
  .fp-cta-secondary {
    display: inline-flex; align-items: center; gap: 7px;
    padding: 11px 22px; border-radius: 6px;
    background: transparent; border: 1px solid var(--border);
    color: var(--text); font-size: 14px; font-weight: 700;
    text-decoration: none; font-family: inherit;
    transition: all 0.15s;
  }
  .fp-cta-secondary:hover { border-color: #1565C0; color: #1565C0; }
  .fp-cta-ghost {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 11px 22px; border-radius: 6px;
    color: var(--text2); font-size: 14px; font-weight: 700;
    text-decoration: none; font-family: inherit; transition: color 0.15s;
  }
  .fp-cta-ghost:hover { color: #1565C0; }

  .fp-trust-row {
    display: flex; flex-wrap: wrap; gap: 18px;
    justify-content: flex-start; margin-top: 24px;
  }
  .fp-trust-item {
    display: flex; align-items: center; gap: 5px;
    font-size: 12.5px; font-weight: 600; color: var(--text3);
  }

  .dash-heading-wrap { text-align: center; margin-bottom: 32px; }
  .dash-heading {
    font-size: clamp(22px,3.2vw,30px); font-weight: 800; color: var(--text);
    margin: 0 0 10px; display: flex; align-items: center; justify-content: center;
    gap: 16px; letter-spacing: -0.02em;
  }
  .dash-line { width: 36px; height: 2px; background: #1976D2; border-radius: 2px; flex-shrink: 0; }
  .dash-heading-sub { font-size: 15px; color: var(--text2); line-height: 1.6; margin: 0; text-align: center; }

  .fp-cap-header { text-align: left; margin-bottom: 32px; }
  .fp-cap-label {
    display: inline-flex; align-items: center; gap: 6px;
    font-size: 12px; font-weight: 700; color: #1565C0;
    text-transform: uppercase; letter-spacing: 0.06em;
    margin-bottom: 10px;
  }
  .fp-cap-heading {
    font-size: clamp(20px,2.8vw,28px); font-weight: 800;
    color: var(--text); margin: 0; letter-spacing: -0.02em;
  }
  .fp-cap-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1px;
    background: var(--border);
    border: 1px solid var(--border);
    border-radius: 8px;
    overflow: hidden;
  }
  .fp-cap-grid-3 { grid-template-columns: repeat(3, 1fr); }
  .fp-cap-card {
    display: flex; align-items: flex-start; gap: 14px;
    padding: 20px; background: var(--bg);
    transition: background 0.15s;
  }
  .fp-cap-card:hover { background: var(--bg2); }
  .fp-cap-check {
    flex-shrink: 0; width: 30px; height: 30px; border-radius: 6px;
    background: rgba(21,101,192,0.08); color: #1565C0;
    display: flex; align-items: center; justify-content: center;
  }
  .fp-cap-text {
    font-size: 14.5px; color: var(--text); line-height: 1.6;
    margin: 4px 0 0; font-weight: 600;
  }
  .fp-cap-sub { font-size: 12.5px; color: var(--text3); line-height: 1.5; margin: 3px 0 0; font-weight: 400; }

  .fp-bottom-cta {
    position: relative;
    padding: clamp(40px,6vh,64px) clamp(16px,4vw,24px);
    text-align: left; overflow: hidden;
    background: #1565C0;
  }
  .fp-bottom-inner { position: relative; z-index: 1; max-width: 100%; margin: 0; }
  .fp-bottom-h {
    font-size: clamp(22px,3.2vw,30px); font-weight: 800;
    color: #fff; margin: 0 0 10px;
    letter-spacing: -0.02em; line-height: 1.2;
  }
  .fp-bottom-sub {
    font-size: 15px; color: rgba(255,255,255,0.85);
    line-height: 1.6; margin: 0 0 28px;
  }
  .fp-bottom-cta .fp-cta-primary { background: #fff; border-color: #fff; color: #1565C0; }
  .fp-bottom-cta .fp-cta-primary:hover { background: rgba(255,255,255,0.9); }
  .fp-bottom-cta .fp-cta-ghost { color: #fff; }
  .fp-bottom-cta .fp-cta-ghost:hover { color: rgba(255,255,255,0.8); }

  @media (max-width: 768px) {
    .fp-cap-grid, .fp-cap-grid-3 { grid-template-columns: 1fr; }
  }
  @media (max-width: 480px) {
    .fp-cta-row { flex-direction: column; width: 100%; }
    .fp-cta-primary, .fp-cta-secondary, .fp-cta-ghost { width: 100%; justify-content: center; }
    .fp-trust-row { flex-direction: column; gap: 8px; }
  }
`;
