import { useEffect } from 'react';

export default function useKeyboardShortcuts(shortcuts) {
  useEffect(() => {
    const handler = (e) => {
      if (!e.key) return;
      const key = e.key.toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;
      const shift = e.shiftKey;

      for (const shortcut of shortcuts) {
        if (!shortcut.key) continue;
        const match =
          (!shortcut.ctrl || ctrl) &&
          (!shortcut.shift || shift) &&
          shortcut.key.toLowerCase() === key;

        if (match) {
          e.preventDefault();
          shortcut.action(e);
          return;
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [shortcuts]);
}
