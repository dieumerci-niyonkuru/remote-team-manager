// How strong a new password looks, shown under the password box when signing
// up or choosing a new password. Only a guide: the server has the final say.

// 0 to 4: longer, mixed case, and numbers with symbols make it stronger.
export function strength(pw) {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8) s += 1;
  if (pw.length >= 12) s += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s += 1;
  else if (/\d|[^A-Za-z0-9]/.test(pw)) s += 0.5;
  return Math.min(4, Math.floor(s));
}

export const STRENGTH_LABEL = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

export default function PasswordMeter({ value, id }) {
  const score = strength(value);
  return (
    <div className="rg-meter" id={id} data-reg-strength={value ? score : 0}>
      <div className="rg-meter-bar" aria-hidden="true">
        {[1, 2, 3, 4].map(i => <span key={i} className={value && score >= i ? 'is-on' : ''} />)}
      </div>
      <span className="rg-meter-label">{value ? `Strength: ${STRENGTH_LABEL[score]}` : 'Longer is stronger: try a short sentence.'}</span>
    </div>
  );
}
