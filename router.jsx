import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

const Ctx = createContext(null);

export function RouterProvider({ children }) {
  const [path, setPath] = useState(window.location.pathname);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Page changes animate with the View Transitions API where supported.
  const navigate = useCallback((to) => {
    const same = to === window.location.pathname;
    if (!same) window.history.pushState(null, '', to);
    const go = () => {
      flushSync(() => setPath(to));
      window.scrollTo({ top: 0, behavior: same ? 'smooth' : 'instant' });
    };
    const root = document.documentElement;
    if (same || !document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return go();
    root.dataset.vt = 'route';
    document.startViewTransition(go).finished.finally(() => { delete root.dataset.vt; });
  }, []);

  return <Ctx.Provider value={{ path, navigate }}>{children}</Ctx.Provider>;
}

export const useRouter = () => useContext(Ctx);

export function Link({ to, onClick, ...rest }) {
  const { navigate } = useRouter();
  return (
    <a
      href={to}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(to);
      }}
      {...rest}
    />
  );
}
