import { useEffect, useId, useRef, useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { safeUrl } from './utils.js';
import { Icons, copyText, shareLink, useFocusTrap } from './ui.jsx';

const SWIPE_PX = 70;
const isTouch = () => window.matchMedia('(pointer: coarse)').matches;

// Full view of one project, with its own URL (/projects/<slug>).
// Browse with the arrows, the keyboard (← →) or by swiping on phones.
export function ProjectDetail({ projects, slug, onClose, onGo }) {
  const boxRef = useRef(null);
  const titleId = useId();
  const [dir, setDir] = useState(0);
  useFocusTrap(boxRef);

  const i = projects.findIndex((p) => p.slug === slug || p.id === slug);
  const p = projects[i];
  const prev = i > 0 ? projects[i - 1] : null;
  const next = i >= 0 && i < projects.length - 1 ? projects[i + 1] : null;
  const go = (to, d) => { if (to) { setDir(d); onGo(to.slug); } };

  // Keyboard: Escape closes, arrows browse. Page behind doesn't scroll.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') go(prev, -1);
      else if (e.key === 'ArrowRight') go(next, 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = overflow; };
  }, []);
  useEffect(() => {
    if (p) document.title = `${p.name} | Abdelhamied Mohamed`;
  }, [p]);

  const url = window.location.href;

  return (
    <m.div
      className="modal-bg detail-bg"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <m.div
        ref={boxRef}
        className="modal detail" role="dialog" aria-modal="true" aria-labelledby={titleId}
        initial={{ opacity: 0, y: 60, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 60, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 320, damping: 30 }}
      >
        <div className="detail-top">
          <span className="num">{p ? `${String(i + 1).padStart(2, '0')} / ${String(projects.length).padStart(2, '0')}` : '404'}</span>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icons.close /></button>
        </div>

        {!p ? (
          <>
            <h3 id={titleId}>Project not found</h3>
            <p className="sub">It may have been renamed or removed.</p>
          </>
        ) : (
          <AnimatePresence mode="popLayout" initial={false} custom={dir}>
            <m.div
              key={p.slug}
              className="detail-body"
              custom={dir}
              variants={{
                enter: (d) => ({ opacity: 0, x: d * 60 }),
                center: { opacity: 1, x: 0 },
                exit: (d) => ({ opacity: 0, x: d * -60 }),
              }}
              initial="enter" animate="center" exit="exit"
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              // Swipe left / right to browse (touch screens only, so text stays selectable on desktop).
              drag={isTouch() ? 'x' : false}
              dragSnapToOrigin dragElastic={0.35} dragDirectionLock
              onDragEnd={(_, { offset, velocity }) => {
                const s = offset.x + velocity.x * 0.2;
                if (s < -SWIPE_PX) go(next, 1);
                else if (s > SWIPE_PX) go(prev, -1);
              }}
            >
              {p.tag && <span className="tag">{p.tag}</span>}
              <h3 id={titleId}>{p.name}</h3>
              {p.detail && <p className="detail-text">{p.detail}</p>}
              {p.stack?.length > 0 && (
                <>
                  <p className="detail-label">Built with</p>
                  <div className="chips">{p.stack.map((x, k) => <span key={`${k}-${x}`}>{x}</span>)}</div>
                </>
              )}
              <div className="detail-actions">
                {safeUrl(p.url) && <a className="btn primary" href={safeUrl(p.url)} target="_blank" rel="noreferrer">View project <span aria-hidden="true">↗</span></a>}
                <button className="btn" onClick={() => shareLink({ title: p.name, text: p.detail, url })}><Icons.share />Share</button>
                <button className="btn" onClick={() => copyText(url, 'Link copied')}><Icons.copy />Copy link</button>
              </div>
            </m.div>
          </AnimatePresence>
        )}

        {p && projects.length > 1 && (
          <div className="detail-nav">
            <button className="btn" onClick={() => go(prev, -1)} disabled={!prev} aria-label="Previous project"><Icons.left /><span>{prev ? prev.name : 'Start'}</span></button>
            <span className="swipe-hint" aria-hidden="true">swipe</span>
            <button className="btn" onClick={() => go(next, 1)} disabled={!next} aria-label="Next project"><span>{next ? next.name : 'End'}</span><Icons.right /></button>
          </div>
        )}
      </m.div>
    </m.div>
  );
}
