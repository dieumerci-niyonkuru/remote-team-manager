// Turns an API error into one sentence a person can act on.
// The backend answers with {"detail": "..."} or {"field": ["..."]}.
export default function errorText(err, fallback = 'Something went wrong. Please try again.') {
  const d = err?.response?.data;
  if (typeof d?.detail === 'string') return d.detail;
  if (typeof d?.error === 'string') return d.error;
  if (d && typeof d === 'object') {
    const first = Object.values(d)[0];
    const msg = Array.isArray(first) ? first[0] : first;
    if (typeof msg === 'string') return msg;
  }
  if (!err?.response) return "Couldn't reach the server. Check your connection and try again.";
  return fallback;
}
