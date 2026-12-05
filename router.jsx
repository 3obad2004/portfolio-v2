import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

const Ctx = createContext(null);

// `bg` is the page that stays visible under an overlay (e.g. a project opened
// from the home page). It lives in history.state so Back/Forward keep it.
const read = () => ({ path: window.location.pathname, bg: window.history.state?.bg || null });

export function RouterProvider({ children }) {
  const [loc, setLoc] = useState(read);

  useEffect(() => {
    const onPop = () => setLoc(read());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Page changes animate with the View Transitions API where supported.
  // overlay: open `to` on top of the current page (it stays visible underneath).
  // replace: swap the history entry instead of adding one (keeps the overlay's page).
  // scroll: jump to the top (off for overlays). Without it there's no page animation.
  const navigate = useCallback((to, { overlay = false, replace = false, scroll = !overlay } = {}) => {
    const here = window.location.pathname;
    const same = to === here;
    const bg = !overlay ? null : replace ? window.history.state?.bg || null : here;
    if (!same || replace) window.history[replace ? 'replaceState' : 'pushState']({ bg }, '', to);
    const go = () => {
      flushSync(() => setLoc({ path: to, bg }));
      if (scroll) window.scrollTo({ top: 0, behavior: same ? 'smooth' : 'instant' });
    };
    const root = document.documentElement;
    if (!scroll || same || !document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return go();
    root.dataset.vt = 'route';
    document.startViewTransition(go).finished.finally(() => { delete root.dataset.vt; });
  }, []);

  return <Ctx.Provider value={{ path: loc.path, bg: loc.bg, navigate }}>{children}</Ctx.Provider>;
}

export const useRouter = () => useContext(Ctx);

export function Link({ to, onClick, overlay, ...rest }) {
  const { navigate } = useRouter();
  return (
    <a
      href={to}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(to, { overlay });
      }}
      {...rest}
    />
  );
}
