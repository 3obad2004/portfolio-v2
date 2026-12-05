import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { useFocusTrap, Icons, toast } from './ui.jsx';
import { uniqueList } from './utils.js';
import { m, AnimatePresence } from 'motion/react';
import { useContent, SINGLE } from './content.jsx';

// What each editable thing looks like in the edit form.
// list: true means "comma separated" text that is stored as an array.
// ar: true adds an optional Arabic version ("<key>_ar") shown in Arabic mode.
const SCHEMAS = {
  projects: {
    title: 'project',
    fields: [
      { key: 'name', label: 'Project name', required: true },
      { ar: true, key: 'tag', label: 'Category', placeholder: 'e.g. Generative AI' },
      { ar: true, key: 'detail', label: 'Description', textarea: true },
      { key: 'stack', label: 'Frameworks and libraries', list: true, placeholder: 'React, Flask, OpenCV' },
      { key: 'url', label: 'Link (optional)', placeholder: 'https://github.com/...' },
      { key: 'image', label: 'Image, GIF or video link (optional)', placeholder: 'https://... .png / .gif / .mp4' },
    ],
  },
  experience: {
    title: 'experience',
    fields: [
      { ar: true, key: 'role', label: 'Role', required: true },
      { ar: true, key: 'org', label: 'Company / organization' },
      { ar: true, key: 'when', label: 'Date', placeholder: 'e.g. 2024 to 2025' },
      { key: 'detail', label: 'Description', textarea: true },
    ],
  },
  skills: {
    title: 'skill group',
    fields: [
      { ar: true, key: 'group', label: 'Group name', required: true },
      { key: 'items', label: 'Skills', list: true, placeholder: 'Python, C++, ROS' },
    ],
  },
  education: {
    title: 'education',
    fields: [
      { ar: true, key: 'name', label: 'School / university', required: true },
      { ar: true, key: 'detail', label: 'Details', textarea: true },
    ],
  },
  links: {
    title: 'contact info',
    fields: [
      { key: 'email', label: 'Email', required: true },
      { key: 'phone', label: 'Phone / WhatsApp (also shown on the CV)', placeholder: '+20 ...' },
      { key: 'github', label: 'GitHub URL' },
      { key: 'linkedin', label: 'LinkedIn URL' },
      { key: 'facebook', label: 'Facebook URL' },
      { key: 'aiPage', label: 'AI page URL' },
      { ar: true, key: 'location', label: 'Location' },
    ],
  },
  profile: {
    title: 'intro',
    fields: [
      { key: 'name', label: 'Name (first word on line 1, the rest on line 2)', required: true },
      { ar: true, key: 'status', label: 'Status badge', placeholder: 'e.g. Open to opportunities' },
      { ar: true, key: 'roles', label: 'Typing roles', list: true, placeholder: 'Robotics Engineer, AI Developer' },
      { ar: true, key: 'bio', label: 'About you', textarea: true },
      { key: 'gradYear', label: 'Graduation year (stat)', placeholder: '2027' },
      { ar: true, key: 'languages', label: 'Languages', placeholder: 'Arabic (native), English (fluent).' },
    ],
  },
  pipeline: {
    title: 'automation loop',
    fields: [
      { ar: true, key: 'title', label: 'Title', required: true },
      { ar: true, key: 'subtitle', label: 'Subtitle', textarea: true },
      { ar: true, key: 'steps', label: 'Steps (3 to 7 work best)', list: true, placeholder: 'Sense, Detect, Reason, Decide, Act' },
    ],
  },
};

const Ctx = createContext(null);

export function AdminProvider({ children }) {
  const { isAdmin, removeItem } = useContent();
  const [loginOpen, setLoginOpen] = useState(false);
  const [editing, setEditing] = useState(null); // { kind, item }
  const [inbox, setInbox] = useState(false);

  const api = {
    isAdmin,
    openLogin: () => { if (!isAdmin) setLoginOpen(true); },
    openInbox: () => setInbox(true),
    edit: (kind, item) => setEditing({ kind, item }),
    remove: async (kind, item) => {
      const label = item.name || item.role || item.group || 'this item';
      if (!window.confirm(`Delete "${label}"?`)) return;
      try { await removeItem(kind, item.id); } catch (e) { window.alert(e.message); }
    },
  };

  return (
    <Ctx.Provider value={api}>
      {children}
      {isAdmin && <AdminBar onInbox={() => setInbox(true)} />}
      <AnimatePresence>
        {loginOpen && <LoginModal key="login" onClose={() => setLoginOpen(false)} />}
        {inbox && isAdmin && <Inbox key="inbox" onClose={() => setInbox(false)} />}
        {editing && <Editor key={`${editing.kind}-${editing.item?.id || 'new'}`} {...editing} onClose={() => setEditing(null)} />}
      </AnimatePresence>
    </Ctx.Provider>
  );
}

export const useAdmin = () => useContext(Ctx);

function Modal({ title, onClose, children }) {
  const boxRef = useRef(null);
  const titleId = useId();
  useFocusTrap(boxRef);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <m.div
      className="modal-bg"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <m.div
        ref={boxRef}
        className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId}
        initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
      >
        <h3 id={titleId}>{title}</h3>
        {children}
      </m.div>
    </m.div>
  );
}

function LoginModal({ onClose }) {
  const { login } = useContent();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await login(pw); onClose(); } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  }

  return (
    <Modal title="Admin mode" onClose={onClose}>
      <form onSubmit={submit} className="form">
        <label>Password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus required /></label>
        {err && <p className="err">{err}</p>}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Checking...' : 'Enter'}</button>
        </div>
      </form>
    </Modal>
  );
}

// Each translatable field is followed by its optional Arabic twin.
const withArabic = (fields) => fields.flatMap((f) => (f.ar
  ? [f, { key: `${f.key}_ar`, label: `${f.label.replace(/ \(.*\)$/, '')} (Arabic, optional)`, list: f.list, textarea: f.textarea, rtl: true }]
  : [f]));

function Editor({ kind, item, onClose }) {
  const { saveItem } = useContent();
  const base = SCHEMAS[kind];
  const schema = { ...base, fields: withArabic(base.fields) };
  const [form, setForm] = useState(() => Object.fromEntries(schema.fields.map((f) => {
    const v = item?.[f.key];
    return [f.key, f.list ? (v || []).join(', ') : v || ''];
  })));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const value = { ...item };
    for (const f of schema.fields) {
      value[f.key] = f.list ? uniqueList(form[f.key]) : form[f.key].trim();
    }
    setBusy(true); setErr('');
    try { await saveItem(kind, value); onClose(); } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  }

  const isNew = !SINGLE.includes(kind) && !item?.id;
  return (
    <Modal title={`${isNew ? 'Add' : 'Edit'} ${schema.title}`} onClose={onClose}>
      <form onSubmit={submit} className="form">
        {schema.fields.map((f, i) => {
          const props = {
            value: form[f.key], required: f.required, placeholder: f.placeholder, autoFocus: i === 0, dir: f.rtl ? 'rtl' : undefined,
            onChange: (e) => setForm({ ...form, [f.key]: e.target.value }),
          };
          return (
            <label key={f.key}>
              {f.label}{f.list && <small> (separate with commas)</small>}
              {f.textarea ? <textarea rows={4} {...props} /> : <input {...props} />}
            </label>
          );
        })}
        {err && <p className="err">{err}</p>}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function useMessages() {
  const { token, logout } = useContent();
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const auth = { Authorization: `Bearer ${token || ''}` };
  const load = async () => {
    try {
      const r = await fetch('/api/message', { headers: auth, cache: 'no-store' });
      if (r.status === 401) { logout(); return; }
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Could not load messages');
      setList(await r.json());
    } catch (e) { setErr(e.message); }
  };
  const remove = async (id) => {
    const r = await fetch(`/api/message?id=${encodeURIComponent(id)}`, { method: 'DELETE', headers: auth });
    if (r.ok) setList((l) => l.filter((x) => x.id !== id)); else toast('Delete failed');
  };
  useEffect(() => { load(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps -- reload when the session changes
  return { list, err, remove };
}

function Inbox({ onClose }) {
  const { list, err, remove } = useMessages();
  return (
    <Modal title={`Inbox${list ? ` (${list.length})` : ''}`} onClose={onClose}>
      {err && <p className="err">{err}</p>}
      {!list && !err && <p className="sub">Loading...</p>}
      {list?.length === 0 && <p className="sub">No messages yet. They show up here when someone uses the contact form.</p>}
      <ul className="inbox">
        {list?.map((x) => (
          <li key={x.id}>
            <div className="inbox-top"><b>{x.name}</b><time>{new Date(x.at).toLocaleString()}</time></div>
            <a href={`mailto:${x.email}?subject=${encodeURIComponent('Re: your message')}`}>{x.email}</a>
            <p>{x.message}</p>
            <div className="tools">
              <a className="btn-mini" href={`mailto:${x.email}?subject=${encodeURIComponent('Re: your message')}`}>Reply</a>
              <button className="danger" onClick={() => { if (window.confirm('Delete this message?')) remove(x.id); }}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      <div className="form-actions"><button className="btn" onClick={onClose}>Close</button></div>
    </Modal>
  );
}

function AdminBar({ onInbox }) {
  const { logout } = useContent();
  return (
    <div className="admin-bar" role="status">
      <span><span className="pulse" /> Admin mode</span>
      <button className="btn" onClick={onInbox}><Icons.inbox />Inbox</button>
      <button className="btn" onClick={logout}>Exit</button>
    </div>
  );
}

// "+ Add ..." button shown at the top of a section in admin mode.
export function AddButton({ kind, label }) {
  const { isAdmin, edit } = useAdmin();
  if (!isAdmin) return null;
  return <button className="btn add-btn" onClick={() => edit(kind)}>+ {label}</button>;
}

// Edit / Delete buttons shown on each item in admin mode.
export function ItemTools({ kind, item, noDelete }) {
  const { isAdmin, edit, remove } = useAdmin();
  if (!isAdmin) return null;
  return (
    <div className="tools">
      <button onClick={() => edit(kind, item)}>Edit</button>
      {!noDelete && <button className="danger" onClick={() => remove(kind, item)}>Delete</button>}
    </div>
  );
}
