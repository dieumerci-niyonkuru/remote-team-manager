// Where to go after a call: back to the page you started or joined it from
// (the chat, a DM, the calendar...). Every page you visit outside a call is
// remembered for this tab, so it works however you reached the call: the
// Call button in chat, the incoming-call pop-up, the lobby or a pasted link.
const KEY = 'rtm-before-call';

export function rememberPage(location) {
  if (!location || location.pathname.startsWith('/call/')) return;
  try { sessionStorage.setItem(KEY, location.pathname + location.search); } catch { /* storage off: falls back to the dashboard */ }
}

export function pageBeforeCall(state) {
  if (typeof state?.from === 'string' && state.from.startsWith('/') && !state.from.startsWith('/call/')) return state.from;
  try { return sessionStorage.getItem(KEY) || '/dashboard'; } catch { return '/dashboard'; }
}
