export const a11yStyles = `
/* Skip to content link: off screen until it gets keyboard focus. It's
   moved fully out of view (its own height plus a margin), so no sliver
   of it shows at the top of the page. */
.skip-link {
  position: absolute;
  top: 0;
  left: 0;
  transform: translateY(calc(-100% - 8px));
  background: #0D47A1;
  color: #fff;
  padding: 10px 16px;
  border-radius: 0 0 8px 0;
  font-weight: 700;
  z-index: 10000;
  transition: transform 0.2s ease-in-out;
}
.skip-link:focus {
  transform: none;
}
`;

import React from 'react';

// Hook to generate a stable, unique ID for ARIA attributes.
export const useA11yId = (prefix: string = 'a11y'): string => {
  const [id] = React.useState(() => `${prefix}-${Math.random().toString(36).substr(2, 9)}`);
  return id;
};
