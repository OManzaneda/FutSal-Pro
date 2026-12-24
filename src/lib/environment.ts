/**
 * Environment detection utility to separate development/preview sandboxes
 * from the public/shared production URL.
 */

export const isDevEnvironment = (): boolean => {
  if (typeof window === 'undefined') return false;
  const hostname = (window.location.hostname || '').toLowerCase();
  return (
    hostname.startsWith('ais-dev-') ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.endsWith('.local')
  );
};
