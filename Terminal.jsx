import { useEffect, useRef, useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { useContent } from './content.jsx';
import { useRouter } from './router.jsx';
import { withSlugs, safeUrl, whatsappUrl } from './utils.js';
import { toggleTheme, toggleSnow, copyText, useFocusTrap } from './ui.jsx';
import { toggleSound, soundOn, play } from './sound.js';
import { toggleCursor } from './Cursor.jsx';

export const openTerminal = () => window.dispatchEvent(new Event('open-terminal'));

const HELP = [
  ['help', 'list commands'],
  ['whoami', 'who built this'],
  ['about', 'short bio'],
  ['ls', 'list everything'],
  ['projects', 'list projects'],
  ['open <n|name>', 'open a project'],
  ['skills', 'tech stack'],
  ['experience', 'work history'],
  ['contact', 'how to reach me'],
  ['whatsapp', 'chat on WhatsApp'],
  ['cv', 'open the CV (ATS-ready)'],
  ['ats', 'match the CV to a job'],
  ['rosrun arm dance', 'make the robot dance'],
  ['theme | snow | sound | cursor', 'toggle settings'],
  ['clear | exit', 'clear / close'],
];
const COMMANDS = ['help', 'whoami', 'about', 'ls', 'projects', 'open', 'skills', 'experience', 'contact', 'cv', 'ats', 'rosrun arm dance', 'theme', 'snow', 'sound', 'cursor', 'clear', 'exit', 'sudo hire-me', 'email', 'whatsapp'];

// A ROS-flavoured shell over the portfolio. Opens with the ` key, the command
// palette, or the "Terminal" button in the hero.
export function Terminal() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      if (e.key === '`' && !typing && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener('open-terminal', onOpen);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('open-terminal', onOpen); window.removeEventListener('keydown', onKey); };
  }, []);
  return <AnimatePresence>{open && <Shell key="term" onClose={() => setOpen(false)} />}</AnimatePresence>;
}

function Shell({ onClose }) {
  const { content } = useContent();
  const { navigate } = useRouter();
  const [lines, setLines] = useState(() => [
    { k: 'sys', t: `ros@abdelhamied:~$ boot --portfolio` },
    { k: 'ok', t: '[ OK ] sensors online   [ OK ] vision model loaded   [ OK ] arm calibrated' },
    { k: 'out', t: "Type 'help' to see what I can do. Tab completes, ↑ ↓ for history." },
  ]);
  const [input, setInput] = useState('');
  const [hist, setHist] = useState([]);
  const [hi, setHi] = useState(-1);
  const boxRef = useRef(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  useFocusTrap(boxRef);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [lines]);
  useEffect(() => { play('open'); return () => play('close'); }, []);

  const projects = withSlugs(content.projects);
  const { links, profile } = content;

  function run(raw) {
    const cmd = raw.trim();
    const out = [{ k: 'in', t: cmd }];
    const say = (t, k = 'out') => out.push({ k, t });
    const [name, ...args] = cmd.split(/\s+/);
    const arg = args.join(' ');
    switch (name.toLowerCase()) {
      case '': break;
      case 'help': HELP.forEach(([c, d]) => say(`${c.padEnd(30, ' ')} ${d}`)); break;
      case 'whoami': say(`${profile.name}: ${(profile.roles || []).join(' · ')}`); break;
      case 'about': case 'cat': say(profile.bio || ''); break;
      case 'ls':
        if (/proj/.test(arg)) { projects.forEach((p, i) => say(`${String(i + 1).padStart(2, '0')}  ${p.name}  [${p.tag || ''}]`)); break; }
        say('projects/   experience/   skills/   cv.pdf   contact.txt   about.txt'); break;
      case 'projects': projects.forEach((p, i) => say(`${String(i + 1).padStart(2, '0')}  ${p.name}  [${p.tag || ''}]`)); say("Open one with: open 1", 'dim'); break;
      case 'open': {
        const n = Number(arg);
        const p = n ? projects[n - 1] : projects.find((x) => x.name.toLowerCase().includes(arg.toLowerCase()) && arg);
        if (!p) { say(`open: no project '${arg}'. Try 'projects'.`, 'err'); play('error'); break; }
        say(`launching ${p.slug}...`, 'ok');
        setTimeout(() => { onClose(); navigate(`/projects/${p.slug}`, { overlay: true }); }, 350);
        break;
      }
      case 'skills': content.skills.forEach((g) => say(`${(g.group || '').padEnd(16, ' ')} ${(g.items || []).join(', ')}`)); break;
      case 'experience': content.experience.forEach((e) => say(`${(e.when || '').padEnd(14, ' ')} ${e.role} @ ${e.org}`)); break;
      case 'contact':
        say(`email     ${links.email}`);
        if (safeUrl(links.github)) say(`github    ${links.github}`);
        if (safeUrl(links.linkedin)) say(`linkedin  ${links.linkedin}`);
        if (links.phone) say(`whatsapp  ${links.phone}`);
        if (safeUrl(links.facebook)) say(`facebook  ${links.facebook}`);
        if (safeUrl(links.aiPage)) say(`ai page   ${links.aiPage}`);
        if (links.location) say(`location  ${links.location}`);
        break;
      case 'email': copyText(links.email, 'Email copied'); say('email copied to clipboard', 'ok'); break;
      case 'whatsapp': case 'wa': {
        const wa = whatsappUrl(links.phone);
        if (wa) { say('opening whatsapp...', 'ok'); window.open(wa, '_blank', 'noopener'); } else say('no phone number set', 'err');
        break;
      }
      case 'cv': say('opening cv...', 'ok'); setTimeout(() => { onClose(); navigate('/cv'); }, 300); break;
      case 'ats': say('opening ATS analyzer...', 'ok'); setTimeout(() => { onClose(); navigate('/cv'); setTimeout(() => document.getElementById('ats')?.scrollIntoView({ behavior: 'smooth' }), 400); }, 300); break;
      case 'rosrun':
        if (/arm\s+(dance|wave)/.test(arg)) { window.dispatchEvent(new Event('robot-dance')); say('[arm_controller] executing trajectory: dance.yaml 🤖', 'ok'); play('success'); }
        else say('usage: rosrun arm dance', 'err');
        break;
      case 'theme': toggleTheme(); say('theme switched', 'ok'); break;
      case 'snow': toggleSnow(); say('snow toggled', 'ok'); break;
      case 'sound': say(`sound ${toggleSound() ? 'on' : 'off'}`, 'ok'); break;
      case 'cursor': toggleCursor(); say('robot cursor toggled', 'ok'); break;
      case 'sudo':
        if (/hire/.test(arg)) { say('[sudo] permission granted. Opening email...', 'ok'); play('success'); window.location.href = `mailto:${links.email}?subject=${encodeURIComponent("Let's work together")}`; }
        else say('nice try 😄', 'err');
        break;
      case 'clear': setLines([]); return;
      case 'exit': case 'quit': onClose(); return;
      default: say(`${name}: command not found. Try 'help'.`, 'err'); play('error');
    }
    setLines((l) => [...l, ...out]);
  }

  function onKey(e) {
    if (e.key === 'Enter') {
      run(input);
      if (input.trim()) setHist((h) => [input, ...h].slice(0, 50));
      setInput(''); setHi(-1);
    } else if (e.key === 'ArrowUp' && hist.length) {
      e.preventDefault(); const n = Math.min(hi + 1, hist.length - 1); setHi(n); setInput(hist[n]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault(); const n = hi - 1; setHi(n); setInput(n >= 0 ? hist[n] : '');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const hit = COMMANDS.filter((c) => c.startsWith(input.toLowerCase()));
      if (hit.length === 1) setInput(`${hit[0]} `);
      else if (hit.length > 1) setLines((l) => [...l, { k: 'dim', t: hit.join('   ') }]);
    } else if (e.key === 'Escape') onClose();
    else if (e.key.length === 1 && soundOn()) play('key');
  }

  return (
    <m.div className="term-bg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <m.div ref={boxRef} className="term" dir="ltr" lang="en" role="dialog" aria-modal="true" aria-label="Terminal"
        initial={{ opacity: 0, y: 30, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        onClick={() => inputRef.current?.focus()}>
        <div className="term-bar">
          <span className="dots"><i /><i /><i /></span>
          <span>ros@abdelhamied: ~</span>
          <button className="icon-btn" onClick={onClose} aria-label="Close terminal">×</button>
        </div>
        <div className="term-body" role="log" aria-live="polite">
          {lines.map((l, i) => (
            <div key={i} className={`tl ${l.k}`}>{l.k === 'in' ? <><span className="ps">ros@abdelhamied:~$</span> {l.t}</> : l.t}</div>
          ))}
          <div className="tl in">
            <span className="ps">ros@abdelhamied:~$</span>
            <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey}
              autoFocus spellCheck={false} autoCapitalize="off" autoComplete="off" aria-label="Command" />
          </div>
          <div ref={endRef} />
        </div>
      </m.div>
    </m.div>
  );
}
