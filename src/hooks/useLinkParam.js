import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

// Links can ask a page to open something: /projects?project=12, /tasks?new=1.
// This calls onValue(value) once for ?<name>=value and then takes it out of
// the address bar, so a refresh or the Back button doesn't do it again.
//
// It waits while the link still has ?ws= (Layout switches to that workspace
// first) and until `ready` is true (the page has loaded its data).
export default function useLinkParam(name, onValue, ready = true) {
  const location = useLocation();
  const navigate = useNavigate();
  const handled = useRef('');

  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams(location.search);
    const value = params.get(name);
    if (value == null || params.has('ws')) return;
    const key = `${location.key}:${name}`;
    if (handled.current === key) return;
    handled.current = key;
    params.delete(name);
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '', hash: location.hash }, { replace: true });
    onValue(value);
  }, [location.search, location.key, ready]); // eslint-disable-line react-hooks/exhaustive-deps
}
