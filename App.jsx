import { useEffect, useMemo, useRef, useState } from 'react';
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
import { withSlugs } from './utils.js';
import {
  CommandPalette, Toaster, ScrollProgress, SplitText, CountUp, Icons, BackToTop,
  useSpotlight, toggleTheme, copyText, shareLink, toggleSnow, useSnowEnabled,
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
  return (
    <>
      <p className="label reveal">{label}</p>
      <div className="section-head reveal">
        <h2><SplitText text={title} /></h2>
        <div className="head-actions">
          {kind && <AddButton kind={kind} label={addLabel} />}
          {more && <Link to={more.to} className="more">{more.label} <span aria-hidden="true">→</span></Link>}
        </div>
      </div>
    </>
  );
}

function ProjectCard({ p, className, style }) {
  return (
    <article className={`card spot tilt ${className}`} style={style}>
      <div className="card-top">
        <span className="num">{String(p.num).padStart(2, '0')}</span>
        {p.tag && <span className="tag">{p.tag}</span>}
      </div>
      {/* The title link stretches over the whole card: tap anywhere to open the project. */}
      <h3><Link to={`/projects/${p.slug}`} overlay className="stretch">{p.name}</Link></h3>
      <p>{p.detail}</p>
      {p.stack?.length > 0 && <div className="chips">{p.stack.map((x, i) => <span key={`${i}-${x}`}>{x}</span>)}</div>}
      {safeUrl(p.url) && <a className="card-link" href={safeUrl(p.url)} target="_blank" rel="noreferrer">View project <span aria-hidden="true">↗</span></a>}
      <ItemTools kind="projects" item={p} />
    </article>
  );
}

function ProjectsSection({ full }) {
  const { content } = useContent();
  const [tag, setTag] = useState('All');
  const [q, setQ] = useState('');
  const all = withSlugs(content.projects).map((p, i) => ({ ...p, num: i + 1 }));
  const tags = ['All', ...new Set(all.map((p) => p.tag).filter(Boolean))];
  const s = q.trim().toLowerCase();
  const list = full
    ? all.filter((p) => (tag === 'All' || p.tag === tag)
      && (!s || `${p.name} ${p.tag} ${p.detail} ${(p.stack || []).join(' ')}`.toLowerCase().includes(s)))
    : all.slice(0, HOME_PROJECTS);
  const more = !full && all.length > HOME_PROJECTS ? { to: '/projects', label: `All ${all.length} projects` } : null;

  return (
    <section id="projects" className="section">
      <SectionHead label="Projects" title="Key projects" kind="projects" addLabel="Add project" more={more} />
      {full && (
        <div className="filters">
          <div className="filter-tags" role="group" aria-label="Filter by category">
            {tags.map((t) => <button key={t} className={t === tag ? 'on' : ''} aria-pressed={t === tag} onClick={() => setTag(t)}>{t}</button>)}
          </div>
          <input type="search" placeholder="Search projects or tech..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search projects" />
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
            No projects match that filter.
          </m.p>
        )}
      </AnimatePresence>
    </section>
  );
}

function ExperienceSection({ full }) {
  const { content } = useContent();
  return (
    <section id="experience" className="section">
      <SectionHead label="Experience" title="Experience and training" kind="experience" addLabel="Add experience"
        more={full ? null : { to: '/experience', label: 'Open page' }} />
      <ol className="timeline">
        {content.experience.map((e, i) => (
          <li key={e.id} className="reveal" style={{ '--d': `${i * 80}ms` }}>
            <span className="dot" />
            <span className="when">{e.when}</span>
            <h3>{e.role} <em>{e.org}</em></h3>
            <p>{e.detail}</p>
            <ItemTools kind="experience" item={e} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function SkillsSection({ full }) {
  const { content } = useContent();
  const all = content.skills.flatMap((g) => g.items || []);
  return (
    <section id="skills" className="section">
      <SectionHead label="Skills" title="Technical skills" kind="skills" addLabel="Add skill group"
        more={full ? null : { to: '/skills', label: 'Open page' }} />
      <div className="skills">
        {content.skills.map((g, i) => (
          <div key={g.id} className="skill spot reveal" style={{ '--d': `${i * 60}ms` }}>
            <h4>{g.group}</h4>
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
  return (
    <section className="section">
      <SectionHead label="Education" title="Education" kind="education" addLabel="Add education" />
      <div className="edu">
        {content.education.map((e) => (
          <div key={e.id} className="spot reveal">
            <h3>{e.name}</h3><p>{e.detail}</p>
            <ItemTools kind="education" item={e} />
          </div>
        ))}
        {content.profile.languages && (
          <div className="spot reveal">
            <h3>Languages</h3><p>{content.profile.languages}</p>
            <ItemTools kind="profile" item={content.profile} noDelete />
          </div>
        )}
      </div>
    </section>
  );
}

function ContactSection() {
  const { links } = useContent().content;
  return (
    <section id="contact" className="section contact reveal">
      <p className="label">Contact</p>
      <h2><SplitText text="Let's build something that moves" /></h2>
      <div className="cta center">
        {links.email && <a className="btn primary" href={`mailto:${links.email}`}><Icons.contact />{links.email}</a>}
        {links.email && <button className="btn" onClick={() => copyText(links.email, 'Email copied')}><Icons.copy />Copy email</button>}
        {safeUrl(links.github) && <a className="btn" href={safeUrl(links.github)} target="_blank" rel="noreferrer">GitHub <span aria-hidden="true">↗</span></a>}
        {safeUrl(links.linkedin) && <a className="btn" href={safeUrl(links.linkedin)} target="_blank" rel="noreferrer">LinkedIn <span aria-hidden="true">↗</span></a>}
        <button className="btn" onClick={sharePortfolio}><Icons.share />Share portfolio</button>
      </div>
      {links.location && <p className="foot">{links.location}</p>}
      <div className="tools-center"><ItemTools kind="links" item={links} noDelete /></div>
    </section>
  );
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
  const { profile, pipeline } = content;
  const [first, ...restWords] = (profile.name || '').trim().split(/\s+/);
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
            {profile.status && <p className="eyebrow"><span className="pulse" /> {profile.status}</p>}
            <h1>{first}{rest && <><br />{rest}</>}</h1>
            <p className="role">&gt; <Typed roles={profile.roles || []} /></p>
            {profile.bio && <p className="lede">{profile.bio}</p>}
            <div className="cta">
              <Link className="btn primary" to="/projects">See my work <span aria-hidden="true">→</span></Link>
              <a className="btn" href={`mailto:${content.links.email}`}>Get in touch</a>
            </div>
            <ul className="stats">
              <li><CountUp value={content.projects.length} /><span>key projects</span></li>
              <li><CountUp value={content.experience.length} /><span>industry roles</span></li>
              {profile.gradYear && (
                <li>
                  {/^\d{4}$/.test(profile.gradYear) ? <CountUp value={Number(profile.gradYear)} from={Number(profile.gradYear) - 7} /> : <b>{profile.gradYear}</b>}
                  <span>B.Sc. expected</span>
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
        <p className="label">Automation loop</p>
        <h2><SplitText text={pipeline.title} /></h2>
        {pipeline.subtitle && <p className="sub">{pipeline.subtitle}</p>}
        {pipeline.steps?.length > 0 && <Pipeline steps={pipeline.steps} />}
        <ItemTools kind="pipeline" item={pipeline} noDelete />
      </section>

      <ProjectsSection />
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
  return (
    <section className="section notfound">
      <p className="label">Error 404</p>
      <h2><SplitText text="Signal lost" now /></h2>
      <p className="sub">This page doesn't exist. It may have moved, or the link has a typo.</p>
      <div className="cta"><Link to="/" className="btn primary">Back to home <span aria-hidden="true">→</span></Link></div>
    </section>
  );
}

function useCommands() {
  const { navigate } = useRouter();
  const { content, isAdmin, logout } = useContent();
  const { edit } = useAdmin();
  const { email, github, linkedin } = content.links;
  return useMemo(() => [
    { group: 'Go to', label: 'Home', icon: 'home', run: () => navigate('/') },
    ...NAV_LINKS.map((l) => ({ group: 'Go to', label: `${l.label} page`, icon: l.id, run: () => navigate(l.to) })),
    { group: 'Actions', label: 'Toggle light / dark mode', icon: 'theme', run: (e) => toggleTheme(e?.clientX ? e : undefined) },
    { group: 'Actions', label: 'Toggle snow', icon: 'snow', run: toggleSnow },
    { group: 'Actions', label: 'Toggle robot cursor', icon: 'cursor', run: toggleCursor },
    { group: 'Actions', label: 'Share this portfolio', icon: 'share', run: sharePortfolio },
    email && { group: 'Actions', label: 'Copy email address', icon: 'copy', run: () => copyText(email, 'Email copied') },
    email && { group: 'Actions', label: 'Send an email', icon: 'contact', run: () => { window.location.href = `mailto:${email}`; } },
    safeUrl(github) && { group: 'Links', label: 'Open GitHub', icon: 'link', run: () => window.open(github, '_blank', 'noopener') },
    safeUrl(linkedin) && { group: 'Links', label: 'Open LinkedIn', icon: 'link', run: () => window.open(linkedin, '_blank', 'noopener') },
    ...(isAdmin ? [
      { group: 'Admin', label: 'Add project', icon: 'projects', run: () => edit('projects') },
      { group: 'Admin', label: 'Add experience', icon: 'experience', run: () => edit('experience') },
      { group: 'Admin', label: 'Add skill group', icon: 'skills', run: () => edit('skills') },
      { group: 'Admin', label: 'Edit contact info', icon: 'contact', run: () => edit('links', content.links) },
      { group: 'Admin', label: 'Exit admin mode', icon: 'exit', run: logout },
    ] : []),
  ].filter(Boolean), [navigate, content, isAdmin, logout, edit, email, github, linkedin]);
}

const DETAIL = /^\/projects\/([^/]+)$/;
const clean = (p) => p.replace(/\/+$/, '') || '/';

export function App() {
  const { path, bg, navigate } = useRouter();
  const { content, ready } = useContent();
  const commands = useCommands();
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
      <a className="skip" href="#main">Skip to content</a>
      <ScrollProgress />
      {snow && <Snow />}
      {page ? (
        <div className="page">
          <PageBar />
          <main id="main" tabIndex={-1}><page.Section full /></main>
        </div>
      ) : <Home />}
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
      <CommandPalette commands={commands} />
      <Toaster />
    </>
  );
}
