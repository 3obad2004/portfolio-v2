import { useEffect, useMemo, useState } from 'react';
import { useContent } from './content.jsx';
import { cvModel, analyzeJob, cvChecks } from './ats.js';
import { downloadCvPdf } from './cvPdf.js';
import { Icons, toast } from './ui.jsx';
import { play } from './sound.js';

// /cv: an ATS-friendly CV built from the portfolio content (always up to date
// with admin edits), a real-text PDF download, and an ATS match checker.
export function CvPage() {
  const { content } = useContent();
  const cv = useMemo(() => cvModel(content), [content]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.location.hash === '#ats') document.getElementById('ats')?.scrollIntoView();
  }, []);

  async function download() {
    setBusy(true);
    try { await downloadCvPdf(cv); play('success'); } catch { toast('Could not create the PDF'); } finally { setBusy(false); }
  }

  return (
    <section className="section cv-page" dir="ltr" lang="en">
      <p className="label">Curriculum vitae</p>
      <div className="section-head">
        <h2>CV</h2>
        <div className="head-actions cv-actions">
          <button className="btn primary" onClick={download} disabled={busy}><Icons.download />{busy ? 'Preparing...' : 'Download PDF'}</button>
          <button className="btn" onClick={() => window.print()}><Icons.print />Print</button>
        </div>
      </div>
      <p className="sub">Built for applicant tracking systems: one column, standard headings, real text. Updates automatically with the portfolio.</p>

      <div className="cv-layout">
        <CvSheet cv={cv} />
        <AtsPanel content={content} />
      </div>
    </section>
  );
}

function CvSheet({ cv }) {
  return (
    <article className="cv" aria-label="CV">
      <header>
        <h1>{cv.name}</h1>
        {cv.headline && <p className="cv-headline">{cv.headline}</p>}
        {cv.contact.length > 0 && <p className="cv-contact">{cv.contact.join('  |  ')}</p>}
      </header>
      {cv.summary && <section><h2>Summary</h2><p>{cv.summary}</p></section>}
      {cv.skills.length > 0 && (
        <section><h2>Skills</h2>
          {cv.skills.map((g) => <p key={g.group}><strong>{g.group}:</strong> {g.items.join(', ')}</p>)}
        </section>
      )}
      {cv.experience.length > 0 && (
        <section><h2>Experience</h2>
          {cv.experience.map((e, i) => (
            <div key={i} className="cv-item">
              <h3><span>{[e.title, e.org].filter(Boolean).join(', ')}</span>{e.when && <span className="cv-when">{e.when}</span>}</h3>
              <ul>{e.bullets.map((b, k) => <li key={k}>{b}</li>)}</ul>
            </div>
          ))}
        </section>
      )}
      {cv.projects.length > 0 && (
        <section><h2>Projects</h2>
          {cv.projects.map((p, i) => (
            <div key={i} className="cv-item">
              <h3><span>{p.title}</span></h3>
              {p.sub && <p className="cv-sub">{p.sub}</p>}
              <ul>{p.bullets.map((b, k) => <li key={k}>{b}</li>)}</ul>
            </div>
          ))}
        </section>
      )}
      {cv.education.length > 0 && (
        <section><h2>Education</h2>
          {cv.education.map((e, i) => <div key={i} className="cv-item"><h3><span>{e.title}</span></h3>{e.detail && <p>{e.detail}</p>}</div>)}
        </section>
      )}
      {cv.languages && <section><h2>Languages</h2><p>{cv.languages}</p></section>}
    </article>
  );
}

function ScoreRing({ score }) {
  const r = 42; const c = 2 * Math.PI * r;
  const tone = score >= 70 ? 'good' : score >= 45 ? 'mid' : 'low';
  return (
    <div className={`ring ${tone}`} role="img" aria-label={`Match score ${score} percent`}>
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={r} className="ring-bg" />
        <circle cx="50" cy="50" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <b>{score}<small>%</small></b>
    </div>
  );
}

function AtsPanel({ content }) {
  const [job, setJob] = useState('');
  const checks = useMemo(() => cvChecks(content), [content]);
  const r = useMemo(() => analyzeJob(job, content), [job, content]);
  const found = r.matched.length + r.missing.length + r.extraMatched.length + r.extraMissing.length;

  useEffect(() => { if (found && r.score >= 70) play('success'); }, [found, r.score]);

  return (
    <aside className="ats" id="ats" aria-labelledby="ats-title">
      <h3 id="ats-title"><Icons.scan /> ATS analyzer</h3>

      <div className="ats-block">
        <p className="detail-label">CV format check</p>
        <ul className="checks">
          {checks.map((c) => (
            <li key={c.label} className={c.ok ? 'ok' : 'no'}>
              <span aria-hidden="true">{c.ok ? '✓' : '!'}</span>
              <span>{c.label}{!c.ok && c.tip && <small> {c.tip}</small>}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="ats-block">
        <label className="detail-label" htmlFor="jd">Match against a job</label>
        <textarea id="jd" rows={7} value={job} onChange={(e) => setJob(e.target.value)}
          placeholder="Paste a job description here to see how well this CV matches it..." />
        {job.trim() && (
          found ? (
            <div className="ats-result" aria-live="polite">
              <div className="ats-score">
                <ScoreRing score={r.score} />
                <p>{r.score >= 70 ? 'Strong match' : r.score >= 45 ? 'Partial match' : 'Low match'}<small>{r.matched.length + r.extraMatched.length} of {found} keywords found</small></p>
              </div>
              {(r.matched.length + r.extraMatched.length) > 0 && (
                <><p className="detail-label">On the CV</p><div className="chips good">{[...r.matched, ...r.extraMatched].map((k) => <span key={k}>{k}</span>)}</div></>
              )}
              {(r.missing.length + r.extraMissing.length) > 0 && (
                <><p className="detail-label">Missing</p><div className="chips miss">{[...r.missing, ...r.extraMissing].map((k) => <span key={k}>{k}</span>)}</div></>
              )}
              {r.notes.length > 0 && <ul className="ats-notes">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
            </div>
          ) : <p className="sub small">No known skills found yet. Paste the full job description.</p>
        )}
      </div>
    </aside>
  );
}
