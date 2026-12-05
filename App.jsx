import { Component, useEffect, useMemo, useRef, useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { NeuralField } from './NeuralField.jsx';
import { RobotArm } from './RobotArm.jsx';
import { Pipeline } from './Pipeline.jsx';
import { useContent, safeUrl } from './content.jsx';
import { useRouter, Link } from './router.jsx';
import { useAdmin, AddButton, ItemTools } from './Admin.jsx';
import { Dock, PageBar, NAV_LINKS } from './Nav.jsx';
import { Snow } from './Snow.jsx';
import { ProjectDetail } from './ProjectDetail.jsx';
import { Cursor, toggleCursor } from './Cursor.jsx';
import { Terminal, openTerminal } from './Terminal.jsx';
import { Diagnostics } from './Diagnostics.jsx';
import { CvPage } from './CvPage.jsx';
import { ContactForm } from './ContactForm.jsx';
import { Media } from './Media.jsx';
import { toggleSound, play } from './sound.js';
import { withSlugs, whatsappUrl } from './utils.js';
import { useT, toggleLang } from './i18n.jsx';
import {
  CommandPalette, Toaster, ScrollProgress, SplitText, CountUp, Icons, BackToTop,
  useSpotlight, toggleTheme, copyText, shareLink, toggleSnow, useSnowEnabled, toast,
} from './ui.jsx';

const HOME_PROJECTS = 3; // home shows a preview, the Projects page shows all

// Re-runs when the page or content changes so newly added items also animate in.
function useReveal(deps) {
  useEffect(() => {
    const els = document.querySelectorAll('.reveal:not(.in)');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps -- caller passes the deps
}

// Types each role, pauses, deletes, moves to the next. One timer at a time,
// always cleaned up; restarts when the roles are edited.
function Typed({ roles }) {
  const list = roles.length ? roles : [''];
  const key = list.join('|');
  const [i, setI] = useState(0);
  const [txt, setTxt] = useState('');
  const [del, setDel] = useState(false);

  useEffect(() => { setI(0); setTxt(''); setDel(false); }, [key]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setTxt(list[0]); return undefined; }
    const word = list[i % list.length];
    const done = !del && txt === word;
    const t = setTimeout(() => {
      if (done) setDel(true);
      else if (!del) setTxt(word.slice(0, txt.length + 1));
      else if (txt) setTxt(txt.slice(0, -1));
      else { setDel(false); setI((n) => (n + 1) % list.length); }
    }, done ? 1100 : del ? 35 : 75);
    return () => clearTimeout(t);
  }, [txt, del, i, key]); // eslint-disable-line react-hooks/exhaustive-deps -- `key` stands for `list`

  return <span className="typed" aria-label={list.join(', ')}><span aria-hidden="true">{txt}</span><i className="caret" /></span>;
}

function SectionHead({ label, title, kind, addLabel, more }) {
  const { t } = useT();
  return (
    <>
      <p className="label reveal">{t(label)}</p>
      <div className="section-head reveal">
        <h2><SplitText text={t(title)} /></h2>
        <div className="head-actions">
          {kind && <AddButton kind={kind} label={addLabel} />}
          {more && <Link to={more.to} className="more">{t(more.label)}{more.count ? ` (${more.count})` : ''} <span aria-hidden="true">→</span></Link>}
        </div>
      </div>
    </>
  );
}

function ProjectCard({ p, className, style }) {
  const { t, tf } = useT();
  return (
    <article className={`card spot tilt ${className}`} style={style}>
      {p.image && <Media src={p.image} alt={p.name} className="card-media" thumb />}
      <div className="card-top">
        <span className="num">{String(p.num).padStart(2, '0')}</span>
        {p.tag && <span className="tag">{tf(p, 'tag')}</span>}
      </div>
      {/* The title link stretches over the whole card: tap anywhere to open the project. */}
      <h3><Link to={`/projects/${p.slug}`} overlay className="stretch">{tf(p, 'name')}</Link></h3>
      <p>{tf(p, 'detail')}</p>
      {p.stack?.length > 0 && <div className="chips">{p.stack.map((x, i) => <span key={`${i}-${x}`}>{x}</span>)}</div>}
      {safeUrl(p.url) && <a className="card-link" href={safeUrl(p.url)} target="_blank" rel="noreferrer">{t('View project')} <span aria-hidden="true">↗</span></a>}
      <ItemTools kind="projects" item={p} />
    </article>
  );
}

function ProjectsSection({ full }) {
  const { content } = useContent();
  const { t, tf } = useT();
  const [tag, setTag] = useState('All');
  const [q, setQ] = useState('');
  const all = withSlugs(content.projects).map((p, i) => ({ ...p, num: i + 1 }));
  const tags = ['All', ...new Set(all.map((p) => p.tag).filter(Boolean))];
  const s = q.trim().toLowerCase();
  const list = full
    ? all.filter((p) => (tag === 'All' || p.tag === tag)
      && (!s || `${p.name} ${p.tag} ${p.detail} ${tf(p, 'tag')} ${tf(p, 'detail')} ${(p.stack || []).join(' ')}`.toLowerCase().includes(s)))
    : all.slice(0, HOME_PROJECTS);
  const more = !full && all.length > HOME_PROJECTS ? { to: '/projects', label: 'All projects', count: all.length } : null;

  return (
    <section id="projects" className="section">
      <SectionHead label="Projects" title="Key projects" kind="projects" addLabel="Add project" more={more} />
      {full && (
        <div className="filters">
          <div className="filter-tags" role="group" aria-label="Filter by category">
            {tags.map((x) => <button key={x} className={x === tag ? 'on' : ''} aria-pressed={x === tag} onClick={() => setTag(x)}>{t(x)}</button>)}
          </div>
          <input type="search" placeholder={t('Search projects or tech...')} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search projects" />
        </div>
      )}
      {full ? (
        // Motion: cards glide to their new spots when filtering, and fade/scale in and out.
        <m.div className="grid" layout>
          <AnimatePresence mode="popLayout">
            {list.map((p, i) => (
              <m.div
                key={p.id}
                className="card-wrap"
                layout
                initial={{ opacity: 0, scale: 0.92, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0, transition: { type: 'spring', stiffness: 260, damping: 26, delay: i * 0.04 } }}
                exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.18 } }}
                transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              >
                <ProjectCard p={p} className="in" />
              </m.div>
            ))}
          </AnimatePresence>
        </m.div>
      ) : (
        <div className="grid">
          {list.map((p, i) => <ProjectCard key={p.id} p={p} className="reveal" style={{ '--d': `${i * 70}ms` }} />)}
        </div>
      )}
      <AnimatePresence>
        {full && list.length === 0 && (
          <m.p className="empty" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {t('No projects match that filter.')}
          </m.p>
        )}
      </AnimatePresence>
    </section>
  );
}

function ExperienceSection({ full }) {
  const { content } = useContent();
  const { tf } = useT();
  return (
    <section id="experience" className="section">
      <SectionHead label="Experience" title="Experience and training" kind="experience" addLabel="Add experience"
        more={full ? null : { to: '/experience', label: 'Open page' }} />
      <ol className="timeline">
        {content.experience.map((e, i) => (
          <li key={e.id} className="reveal" style={{ '--d': `${i * 80}ms` }}>
            <span className="dot" />
            <span className="when">{tf(e, 'when')}</span>
            <h3>{tf(e, 'role')} <em>{tf(e, 'org')}</em></h3>
            <p>{tf(e, 'detail')}</p>
            <ItemTools kind="experience" item={e} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function SkillsSection({ full }) {
  const { content } = useContent();
  const { tf } = useT();
  const all = content.skills.flatMap((g) => g.items || []);
  return (
    <section id="skills" className="section">
      <SectionHead label="Skills" title="Technical skills" kind="skills" addLabel="Add skill group"
        more={full ? null : { to: '/skills', label: 'Open page' }} />
      <div className="skills">
        {content.skills.map((g, i) => (
          <div key={g.id} className="skill spot reveal" style={{ '--d': `${i * 60}ms` }}>
            <h4>{tf(g, 'group')}</h4>
            <div className="chips">{(g.items || []).map((x, i) => <span key={`${i}-${x}`}>{x}</span>)}</div>
            <ItemTools kind="skills" item={g} />
          </div>
        ))}
      </div>
      {all.length > 0 && (
        <div className="marquee" aria-hidden="true">
          <div>{[...all, ...all].map((x, i) => <span key={i}>{x}</span>)}</div>
        </div>
      )}
    </section>
  );
}

function EducationSection() {
  const { content } = useContent();
  const { t, tf } = useT();
  return (
    <section className="section">
      <SectionHead label="Education" title="Education" kind="education" addLabel="Add education" />
      <div className="edu">
        {content.education.map((e) => (
          <div key={e.id} className="spot reveal">
            <h3>{tf(e, 'name')}</h3><p>{tf(e, 'detail')}</p>
            <ItemTools kind="education" item={e} />
          </div>
        ))}
        {content.profile.languages && (
          <div className="spot reveal">
            <h3>{t('Languages')}</h3><p>{tf(content.profile, 'languages')}</p>
            <ItemTools kind="profile" item={content.profile} noDelete />
          </div>
        )}
      </div>
    </section>
  );
}

function ContactSection() {
  const { links } = useContent().content;
  const { t, tf } = useT();
  return (
    <section id="contact" className="section contact reveal">
      <p className="label">{t('Contact')}</p>
      <h2><SplitText text={t("Let's build something that moves")} /></h2>
      <div className="cta center">
        {links.email && <a className="btn primary" href={`mailto:${links.email}`}><Icons.contact />{links.email}</a>}
        {links.email && <button className="btn" onClick={() => copyText(links.email, t('Email copied'))}><Icons.copy />{t('Copy email')}</button>}
        {whatsappUrl(links.phone) && <a className="btn wa" href={whatsappUrl(links.phone)} target="_blank" rel="noreferrer"><Icons.whatsapp />WhatsApp</a>}
        {safeUrl(links.linkedin) && <a className="btn" href={safeUrl(links.linkedin)} target="_blank" rel="noreferrer">LinkedIn <span aria-hidden="true">↗</span></a>}
        {safeUrl(links.github) && <a className="btn" href={safeUrl(links.github)} target="_blank" rel="noreferrer">GitHub <span aria-hidden="true">↗</span></a>}
        {safeUrl(links.facebook) && <a className="btn" href={safeUrl(links.facebook)} target="_blank" rel="noreferrer"><Icons.facebook />Facebook</a>}
        {safeUrl(links.aiPage) && <a className="btn" href={safeUrl(links.aiPage)} target="_blank" rel="noreferrer"><Icons.bot />{t('AI page')}</a>}
        <Link className="btn" to="/cv"><Icons.cv />{t('CV')}</Link>
        <button className="btn" onClick={sharePortfolio}><Icons.share />{t('Share portfolio')}</button>
      </div>
      {links.location && <p className="foot">{tf(links, 'location')}</p>}
      <p className="or"><span>{t('or send a message')}</span></p>
      <ContactForm />
      <div className="tools-center"><ItemTools kind="links" item={links} noDelete /></div>
    </section>
  );
}

// Robot mode: the arm dances (also the secret code, see useSecretCode).
function robotMode() {
  window.dispatchEvent(new Event('robot-dance'));
  document.documentElement.classList.add('robot-mode');
  setTimeout(() => document.documentElement.classList.remove('robot-mode'), 5200);
  toast('🤖 Robot mode engaged');
  play('success');
  if (window.location.pathname !== '/') document.getElementById('top')?.scrollIntoView({ behavior: 'smooth' });
}

// Easter egg: the Konami code (↑ ↑ ↓ ↓ ← → ← → B A) or typing "robot".
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
function useSecretCode() {
  useEffect(() => {
    let keys = [];
    const on = (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      keys = [...keys, e.key.length === 1 ? e.key.toLowerCase() : e.key].slice(-10);
      if (KONAMI.every((k, i) => keys[i] === k) || keys.slice(-5).join('') === 'robot') { keys = []; robotMode(); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}

function sharePortfolio() {
  shareLink({ title: 'Abdelhamied Mohamed | Portfolio', text: 'Robotics, automation and AI projects', url: window.location.origin });
}

// Pause the hero's background animation when it's scrolled out of view.
function useOffscreenClass(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => el.classList.toggle('offscreen', !e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
}

function Home() {
  const { content } = useContent();
  const { t, tf, tl } = useT();
  const { profile, pipeline } = content;
  const [first, ...restWords] = (tf(profile, 'name') || '').trim().split(/\s+/);
  const rest = restWords.join(' ');
  const heroRef = useRef(null);
  useOffscreenClass(heroRef);
  return (
    <>
      <Dock />

      <header id="top" className="hero" ref={heroRef}>
        <div className="aurora" aria-hidden="true"><span /><span /><span /></div>
        <NeuralField />
        <div className="hero-inner">
          <div className="hero-copy">
            {profile.status && <p className="eyebrow"><span className="pulse" /> {tf(profile, 'status')}</p>}
            <h1>{first}{rest && <><br />{rest}</>}</h1>
            <p className="role">&gt; <Typed roles={tl(profile, 'roles')} /></p>
            {profile.bio && <p className="lede">{tf(profile, 'bio')}</p>}
            <div className="cta">
              <Link className="btn primary" to="/projects">{t('See my work')} <span aria-hidden="true">→</span></Link>
              <a className="btn" href={`mailto:${content.links.email}`}>{t('Get in touch')}</a>
            </div>
            <div className="hero-tools">
              <Link className="chip-btn" to="/cv"><Icons.cv />{t('CV · ATS-ready')}</Link>
              <button className="chip-btn" onClick={openTerminal}><Icons.terminal />{t('Terminal')} <kbd>`</kbd></button>
            </div>
            <ul className="stats">
              <li><CountUp value={content.projects.length} /><span>{t('key projects')}</span></li>
              <li><CountUp value={content.experience.length} /><span>{t('industry roles')}</span></li>
              {profile.gradYear && (
                <li>
                  {/^\d{4}$/.test(profile.gradYear) ? <CountUp value={Number(profile.gradYear)} from={Number(profile.gradYear) - 7} /> : <b>{profile.gradYear}</b>}
                  <span>{t('B.Sc. expected')}</span>
                </li>
              )}
            </ul>
            <ItemTools kind="profile" item={profile} noDelete />
          </div>
          <div className="hero-art"><RobotArm /></div>
        </div>
        <a href="#pipeline" className="scroll" aria-label="Scroll down"><span /></a>
      </header>

      <main id="main" tabIndex={-1}>
      <section id="pipeline" className="section reveal">
        <p className="label">{t('Automation loop')}</p>
        <h2><SplitText text={tf(pipeline, 'title')} /></h2>
        {pipeline.subtitle && <p className="sub">{tf(pipeline, 'subtitle')}</p>}
        {pipeline.steps?.length > 0 && <Pipeline steps={tl(pipeline, 'steps')} />}
        <ItemTools kind="pipeline" item={pipeline} noDelete />
      </section>

      <ProjectsSection />
      <Diagnostics />
      <ExperienceSection />
      <SkillsSection />
      <EducationSection />
      <ContactSection />
      </main>
    </>
  );
}

// Standalone pages opened from the navbar: no main navbar, just a top bar with Back.
const PAGES = {
  '/projects': { Section: ProjectsSection, title: 'Projects' },
  '/experience': { Section: ExperienceSection, title: 'Experience' },
  '/skills': { Section: SkillsSection, title: 'Skills' },
  '/contact': { Section: ContactSection, title: 'Contact' },
  '/cv': { Section: CvPage, title: 'CV' },
};
const BASE_TITLE = 'Abdelhamied Mohamed | Robotics, Automation & AI';

// Unknown URLs: a real "not found" page instead of silently showing home,
// marked noindex so search engines don't list it.
function NotFound() {
  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots'; m.content = 'noindex';
    document.head.appendChild(m);
    return () => m.remove();
  }, []);
  const { t } = useT();
  return (
    <section className="section notfound">
      <p className="label">{t('Error 404')}</p>
      <h2><SplitText text={t('Signal lost')} now /></h2>
      <p className="sub">{t("This page doesn't exist. It may have moved, or the link has a typo.")}</p>
      <div className="cta"><Link to="/" className="btn primary">{t('Back to home')} <span aria-hidden="true">→</span></Link></div>
    </section>
  );
}

function useCommands() {
  const { navigate } = useRouter();
  const { content, isAdmin, logout } = useContent();
  const { edit, openInbox } = useAdmin();
  const { email, github, linkedin } = content.links;
  return useMemo(() => [
    { group: 'Go to', label: 'Home', icon: 'home', run: () => navigate('/') },
    ...NAV_LINKS.map((l) => ({ group: 'Go to', label: `${l.label} page`, icon: l.id, run: () => navigate(l.to) })),
    { group: 'Go to', label: 'CV (ATS-ready)', icon: 'cv', run: () => navigate('/cv') },
    { group: 'Actions', label: 'Open terminal', icon: 'terminal', run: openTerminal },
    { group: 'Actions', label: 'ATS: match my CV to a job', icon: 'scan', run: () => { navigate('/cv'); setTimeout(() => document.getElementById('ats')?.scrollIntoView({ behavior: 'smooth' }), 400); } },
    { group: 'Actions', label: 'العربية / English', icon: 'globe', run: toggleLang },
    { group: 'Actions', label: 'Toggle light / dark mode', icon: 'theme', run: (e) => toggleTheme(e?.clientX ? e : undefined) },
    { group: 'Actions', label: 'Toggle snow', icon: 'snow', run: toggleSnow },
    { group: 'Actions', label: 'Toggle robot cursor', icon: 'cursor', run: toggleCursor },
    { group: 'Actions', label: 'Toggle sound effects', icon: 'sound', run: () => toast(toggleSound() ? 'Sound on' : 'Sound off') },
    { group: 'Actions', label: 'Make the robot dance', icon: 'bot', run: robotMode },
    { group: 'Actions', label: 'Share this portfolio', icon: 'share', run: sharePortfolio },
    email && { group: 'Actions', label: 'Copy email address', icon: 'copy', run: () => copyText(email, 'Email copied') },
    email && { group: 'Actions', label: 'Send an email', icon: 'contact', run: () => { window.location.href = `mailto:${email}`; } },
    safeUrl(github) && { group: 'Links', label: 'Open GitHub', icon: 'link', run: () => window.open(github, '_blank', 'noopener') },
    safeUrl(linkedin) && { group: 'Links', label: 'Open LinkedIn', icon: 'link', run: () => window.open(linkedin, '_blank', 'noopener') },
    whatsappUrl(content.links.phone) && { group: 'Links', label: 'Chat on WhatsApp', icon: 'whatsapp', run: () => window.open(whatsappUrl(content.links.phone), '_blank', 'noopener') },
    ...(isAdmin ? [
      { group: 'Admin', label: 'Add project', icon: 'projects', run: () => edit('projects') },
      { group: 'Admin', label: 'Add experience', icon: 'experience', run: () => edit('experience') },
      { group: 'Admin', label: 'Add skill group', icon: 'skills', run: () => edit('skills') },
      { group: 'Admin', label: 'Inbox (contact messages)', icon: 'inbox', run: openInbox },
      { group: 'Admin', label: 'Edit contact info', icon: 'contact', run: () => edit('links', content.links) },
      { group: 'Admin', label: 'Exit admin mode', icon: 'exit', run: logout },
    ] : []),
  ].filter(Boolean), [navigate, content, isAdmin, logout, edit, openInbox, email, github, linkedin]);
}

// If any part of a page crashes, show a way out instead of a blank screen.
class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.error(err); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="section notfound">
        <p className="label">System fault</p>
        <h2>Something went wrong on this page</h2>
        <div className="cta">
          <button className="btn primary" onClick={() => window.location.reload()}>Reload</button>
          <a className="btn" href="/">Home</a>
        </div>
      </section>
    );
  }
}

const DETAIL = /^\/projects\/([^/]+)$/;
const clean = (p) => p.replace(/\/+$/, '') || '/';

export function App() {
  const { path, bg, navigate } = useRouter();
  const { content, ready } = useContent();
  const commands = useCommands();
  const { t } = useT();
  const snow = useSnowEnabled();

  // /projects/<slug> opens a project on top of the page it was opened from
  // (home or Projects); a shared link opens it over the Projects page.
  const detail = DETAIL.exec(clean(path))?.[1];
  const base = detail ? (bg && !DETAIL.test(clean(bg)) ? clean(bg) : '/projects') : clean(path);
  const page = useMemo(
    () => (base === '/' ? null : PAGES[base] || { Section: NotFound, title: 'Page not found' }),
    [base],
  );
  const projects = useMemo(() => withSlugs(content.projects), [content.projects]);
  useReveal([base, content, ready]);
  useSpotlight();
  useSecretCode();
  useEffect(() => { // the open project sets its own title
    if (!detail) document.title = page ? `${page.title} | Abdelhamied Mohamed` : BASE_TITLE;
  }, [page, detail]);

  const closeDetail = () => {
    if (bg) window.history.back(); // back to exactly where the visitor was
    else navigate('/projects', { replace: true, scroll: false });
  };

  // Brief loader on a first visit while the saved content loads (see content.jsx).
  if (!ready) return <div className="boot" role="status" aria-label="Loading"><span className="logo-dot" /></div>;

  return (
    <>
      <a className="skip" href="#main">{t('Skip to content')}</a>
      <ScrollProgress />
      {snow && base !== '/cv' && <Snow />}
      <ErrorBoundary key={base}>
        {page ? (
          <div className="page">
            <PageBar />
            <main id="main" tabIndex={-1}><page.Section full /></main>
          </div>
        ) : <Home />}
      </ErrorBoundary>
      <AnimatePresence>
        {detail && (
          <ProjectDetail
            key="detail" projects={projects} slug={decodeURIComponent(detail)} onClose={closeDetail}
            onGo={(s) => navigate(`/projects/${s}`, { overlay: true, replace: true })}
          />
        )}
      </AnimatePresence>
      <BackToTop />
      <Cursor />
      <Terminal />
      <CommandPalette commands={commands} />
      <Toaster />
    </>
  );
}
