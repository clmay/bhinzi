// The app is served from a domain root in dev and in the Tauri shell, and from a
// sub-path on GitHub Pages (`BASE_PATH`, see vite.config.ts). Routes and links are
// written as app paths ('/brews'); the router treats a leading '/' as a full
// document path and never adds its base, so links and navigations go through `to`.

/** '' at a domain root, '/bhinzi' under a sub-path. */
export const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** The document path for an app path: '/brews' becomes '/bhinzi/brews'. */
export const to = (path: string) => base + path;

/** The app path for a document path, as `location.pathname` reports it. */
export const appPath = (pathname: string) =>
  (base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname) || '/';
