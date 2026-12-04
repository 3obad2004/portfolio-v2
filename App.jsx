import React, { useEffect, useState } from 'react';
import { NeuralField } from './NeuralField.jsx';
import { RobotArm } from './RobotArm.jsx';
import { Pipeline } from './Pipeline.jsx';
import { useContent, safeUrl } from './content.jsx';
import { useRouter, Link } from './router.jsx';
import { useAdmin, AddButton, ItemTools } from './Admin.jsx';

const roles = ['Robotics Engineer', 'Automation Builder', 'AI Developer', 'Computer Vision'];

// Re-runs when the page or content changes so newly added items also animate in.
function useReveal(deps) {
  useEffect(() => {
    const els = document.querySelectorAll('.reveal:not(.in)');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, deps);
}

function Typed() {
  const [i, setI] = useState(0);
  const [txt, setTxt] = useState('');
  const [del, setDel] = useState(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setTxt(roles[0]); return; }
    const word = roles[i];
    const t = setTimeout(() => {
      if (!del) { setTxt(word.slice(0, txt.length + 1)); if (txt.length + 1 === word.length) setTimeout(() => setDel(true), 1100); }
      else { setTxt(word.slice(0, txt.length - 1)); if (txt.length - 1 === 0) { setDel(false); setI((i + 1) % roles.length); } }
    }, del ? 35 : 75);
    return () => clearTimeout(t);
  }, [txt, del, i]);
  return <span className="typed">{txt}<i className="caret" /></span>;
}

// Double-click the logo to open admin mode.
function Logo() {
  const { openLogin } = useAdmin();
  return (
    <Link to="/" className="logo" onDoubleClick={openLogin} title="AM">
      <span className="logo-dot" />AM
    </Link>
  );
}

function SectionHead({ label, title, kind, addLabel }) {
  return (
    <>
      <p className="label reveal">{label}</p>
      <div className="section-head reveal">
        <h2>{title}</h2>
        {kind && <AddButton kind={kind} label={addLabel} />}
      </div>
    </>
  );
}

function ProjectsSection() {
  const { content } = useContent();
  return (
    <section id="projects" className="section">
      <SectionHead label="Projects" title="Key projects" kind="projects" addLabel="Add project" />
      <div className="grid">
        {content.projects.map((p, i) => (
          <article key={p.id} className="card reveal" style={{ '--d': `${i * 70}ms` }}>
            <div className="card-top">
              <span className="num">{String(i + 1).padStart(2, '0')}</span>
              {p.tag && <span className="tag">{p.tag}</span>}
            </div>
            <h3>{p.name}</h3>
            <p>{p.detail}</p>
            {p.stack?.length > 0 && <div className="chips">{p.stack.map((s) => <span key={s}>{s}</span>)}</div>}
            {safeUrl(p.url) && <a className="card-link" href={safeUrl(p.url)} target="_blank" rel="noreferrer">View project ↗</a>}
            <ItemTools kind="projects" item={p} />
          </article>
        ))}
      </div>
    </section>
  );
}

function ExperienceSection() {
  const { content } = useContent();
  return (
    <section id="experience" className="section">
      <SectionHead label="Experience" title="Experience and training" kind="experience" addLabel="Add experience" />
      <ol className="timeline">
        {content.experience.map((e) => (
          <li key={e.id} className="reveal">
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

function SkillsSection() {
  const { content } = useContent();
  const all = content.skills.flatMap((g) => g.items || []);
  return (
    <section id="skills" className="section">
      <SectionHead label="Skills" title="Technical skills" kind="skills" addLabel="Add skill group" />
      <div className="skills">
        {content.skills.map((g) => (
          <div key={g.id} className="skill reveal">
            <h4>{g.group}</h4>
            <div className="chips">{(g.items || []).map((s) => <span key={s}>{s}</span>)}</div>
            <ItemTools kind="skills" item={g} />
          </div>
        ))}
      </div>
      {all.length > 0 && (
        <div className="marquee" aria-hidden="true">
          <div>{[...all, ...all].map((s, i) => <span key={i}>{s}</span>)}</div>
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
          <div key={e.id} className="reveal">
            <h3>{e.name}</h3><p>{e.detail}</p>
            <ItemTools kind="education" item={e} />
          </div>
        ))}
        <div className="reveal"><h3>Languages</h3><p>Arabic (native), English (fluent).</p></div>
      </div>
    </section>
  );
}

function ContactSection() {
  const { links } = useContent().content;
  return (
    <section id="contact" className="section contact reveal">
      <p className="label">Contact</p>
      <h2>Let's build something that moves</h2>
      <div className="cta center">
        {links.email && <a className="btn primary" href={`mailto:${links.email}`}>{links.email}</a>}
        {safeUrl(links.github) && <a className="btn" href={safeUrl(links.github)} target="_blank" rel="noreferrer">GitHub</a>}
        {safeUrl(links.linkedin) && <a className="btn" href={safeUrl(links.linkedin)} target="_blank" rel="noreferrer">LinkedIn</a>}
      </div>
      {links.location && <p className="foot">{links.location}</p>}
      <div className="tools-center"><ItemTools kind="links" item={links} noDelete /></div>
    </section>
  );
}

function Home() {
  const { content } = useContent();
  return (
    <>
      <nav className="nav">
        <Logo />
        <div>
          <Link to="/projects">Projects</Link>
          <Link to="/experience">Experience</Link>
          <Link to="/skills">Skills</Link>
          <Link to="/contact">Contact</Link>
        </div>
      </nav>

      <header id="top" className="hero">
        <NeuralField />
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="eyebrow"><span className="pulse" /> System online</p>
            <h1>Abdelhamied<br />Mohamed</h1>
            <p className="role">&gt; <Typed /></p>
            <p className="lede">Third-year Computer Science student at Helwan National University, majoring in Robotics and AI. I build AI systems, embedded robotics and full-stack software, from LLM chatbots and vision pipelines to control loops.</p>
            <div className="cta">
              <a className="btn primary" href="#projects">See my work</a>
              <a className="btn" href={`mailto:${content.links.email}`}>Get in touch</a>
            </div>
            <ul className="stats">
              <li><b>{content.projects.length}</b><span>key projects</span></li>
              <li><b>{content.experience.length}</b><span>industry roles</span></li>
              <li><b>2027</b><span>B.Sc. expected</span></li>
            </ul>
          </div>
          <div className="hero-art"><RobotArm /></div>
        </div>
        <a href="#pipeline" className="scroll" aria-label="Scroll down"><span /></a>
      </header>

      <section id="pipeline" className="section reveal">
        <p className="label">Automation loop</p>
        <h2>From signal to action</h2>
        <p className="sub">The pattern behind most of my work: sense the world, run it through a model, then act on the result.</p>
        <Pipeline />
      </section>

      <ProjectsSection />
      <ExperienceSection />
      <SkillsSection />
      <EducationSection />
      <ContactSection />
    </>
  );
}

// Standalone pages opened from the navbar: no navbar, just a back button.
const PAGES = {
  '/projects': ProjectsSection,
  '/experience': ExperienceSection,
  '/skills': SkillsSection,
  '/contact': ContactSection,
};

function Page({ Section }) {
  return (
    <div className="page">
      <div className="page-bar">
        <Link to="/" className="btn">← Back</Link>
        <Logo />
      </div>
      <Section />
    </div>
  );
}

export function App() {
  const { path } = useRouter();
  const { content } = useContent();
  useReveal([path, content]);
  const Section = PAGES[path.replace(/\/+$/, '') || '/'];
  return Section ? <Page Section={Section} /> : <Home />;
}
