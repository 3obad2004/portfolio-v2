import { useEffect, useRef, useState } from 'react';
import { m } from 'motion/react';
import { Link, useRouter } from './router.jsx';
import { useAdmin } from './Admin.jsx';
import { Icons, ThemeToggle, SnowToggle, openPalette } from './ui.jsx';
import { useT, LangToggle } from './i18n.jsx';

export const NAV_LINKS = [
  { id: 'projects', to: '/projects', label: 'Projects' },
  { id: 'experience', to: '/experience', label: 'Experience' },
  { id: 'skills', to: '/skills', label: 'Skills' },
  { id: 'contact', to: '/contact', label: 'Contact' },
];

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

// Double-click the logo to open admin mode. A single click goes home, but only
// after a short wait, so a double-click on an inner page doesn't navigate away.
const DOUBLE_CLICK_MS = 260;

export function Logo() {
  const { openLogin } = useAdmin();
  const { navigate } = useRouter();
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onClick = (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab etc.
    e.preventDefault();
    clearTimeout(timer.current);
    if (e.detail > 1) return; // part of a double-click
    timer.current = setTimeout(() => navigate('/'), DOUBLE_CLICK_MS);
  };
  const onDoubleClick = (e) => {
    e.preventDefault();
    clearTimeout(timer.current);
    openLogin();
  };

  return (
    <a href="/" className="logo" onClick={onClick} onDoubleClick={onDoubleClick} aria-label="Home">
      <span className="logo-dot" />AM
    </a>
  );
}

function PaletteButton() {
  return (
    <button className="kbd-btn" onClick={openPalette} aria-label="Open command palette" aria-haspopup="dialog" title="Quick actions">
      <Icons.search /><span>{isMac ? '⌘K' : 'Ctrl K'}</span>
    </button>
  );
}

// Floating glass dock: spring highlight follows hover, rests on the section
// you're reading (scroll spy), hides on scroll down and returns on scroll up.
export function Dock() {
  const { t } = useT();
  const [hover, setHover] = useState(null);
  const [active, setActive] = useState(null);
  const [hidden, setHidden] = useState(false);
  const current = hover ?? active;

  useEffect(() => {
    const els = NAV_LINKS.map((l) => document.getElementById(l.id)).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); }),
      { rootMargin: '-45% 0px -50% 0px' },
    );
    els.forEach((el) => io.observe(el));

    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) > 6) { setHidden(y > last && y > 240); last = y; }
      if (y < window.innerHeight * 0.5) setActive(null);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { io.disconnect(); window.removeEventListener('scroll', onScroll); };
  }, []);

  return (
    <header className={`dock${hidden ? ' hide' : ''}`} onFocus={() => setHidden(false)}>
      <Logo />
      <nav className="dock-links" onMouseLeave={() => setHover(null)} aria-label="Main">
        {NAV_LINKS.map((l) => {
          const Ic = Icons[l.id];
          return (
            <Link key={l.id} to={l.to} data-id={l.id} className={current === l.id ? 'on' : ''}
              onMouseEnter={() => setHover(l.id)} onFocus={() => setHover(l.id)} onBlur={() => setHover(null)} aria-label={t(l.label)}>
              {/* Motion: one shared highlight that springs from link to link */}
              {current === l.id && (
                <m.span layoutId="dock-ind" className="dock-ind" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />
              )}
              <Ic /><span>{t(l.label)}</span>
            </Link>
          );
        })}
      </nav>
      <div className="dock-actions">
        <PaletteButton />
        <SnowToggle />
        <LangToggle />
        <ThemeToggle />
      </div>
    </header>
  );
}

// Top bar on the standalone pages (no main navbar there).
export function PageBar() {
  const { t } = useT();
  return (
    <div className="page-bar">
      <Link to="/" className="btn">{t('← Back')}</Link>
      <div className="right">
        <PaletteButton />
        <SnowToggle />
        <LangToggle />
        <ThemeToggle />
        <Logo />
      </div>
    </div>
  );
}
