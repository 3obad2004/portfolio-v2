import React, { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { useFocusTrap } from './ui.jsx';
import { motion, AnimatePresence } from 'motion/react';
import { useContent, SINGLE } from './content.jsx';

// What each editable thing looks like in the edit form.
// list: true means "comma separated" text that is stored as an array.
const SCHEMAS = {
  projects: {
    title: 'project',
    fields: [
      { key: 'name', label: 'Project name', required: true },
      { key: 'tag', label: 'Category', placeholder: 'e.g. Generative AI' },
      { key: 'detail', label: 'Description', textarea: true },
      { key: 'stack', label: 'Frameworks and libraries', list: true, placeholder: 'React, Flask, OpenCV' },
      { key: 'url', label: 'Link (optional)', placeholder: 'https://github.com/...' },
    ],
  },
  experience: {
    title: 'experience',
    fields: [
      { key: 'role', label: 'Role', required: true },
      { key: 'org', label: 'Company / organization' },
      { key: 'when', label: 'Date', placeholder: 'e.g. 2024 to 2025' },
      { key: 'detail', label: 'Description', textarea: true },
    ],
  },
  skills: {
    title: 'skill group',
    fields: [
      { key: 'group', label: 'Group name', required: true },
      { key: 'items', label: 'Skills', list: true, placeholder: 'Python, C++, ROS' },
    ],
  },
  education: {
    title: 'education',
    fields: [
      { key: 'name', label: 'School / university', required: true },
      { key: 'detail', label: 'Details', textarea: true },
    ],
  },
  links: {
    title: 'contact info',
    fields: [
      { key: 'email', label: 'Email', required: true },
      { key: 'github', label: 'GitHub URL' },
      { key: 'linkedin', label: 'LinkedIn URL' },
      { key: 'location', label: 'Location' },
    ],
  },
  profile: {
    title: 'intro',
    fields: [
      { key: 'name', label: 'Name (first word on line 1, the rest on line 2)', required: true },
      { key: 'status', label: 'Status badge', placeholder: 'e.g. Open to opportunities' },
      { key: 'roles', label: 'Typing roles', list: true, placeholder: 'Robotics Engineer, AI Developer' },
      { key: 'bio', label: 'About you', textarea: true },
      { key: 'gradYear', label: 'Graduation year (stat)', placeholder: '2027' },
      { key: 'languages', label: 'Languages', placeholder: 'Arabic (native), English (fluent).' },
    ],
  },
  pipeline: {
    title: 'automation loop',
    fields: [
      { key: 'title', label: 'Title', required: true },
      { key: 'subtitle', label: 'Subtitle', textarea: true },
      { key: 'steps', label: 'Steps (3 to 7 work best)', list: true, placeholder: 'Sense, Detect, Reason, Decide, Act' },
    ],
  },
};

// "React, react , Flask," -> ["React", "Flask"]: trims, drops empties and
// case-insensitive duplicates (first spelling wins).
function uniqueList(text) {
  const seen = new Set();
  return text.split(',').map((x) => x.trim()).filter((x) => {
    const k = x.toLowerCase();
    if (!x || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const Ctx = createContext(null);

export function AdminProvider({ children }) {
  const { isAdmin, removeItem } = useContent();
  const [loginOpen, setLoginOpen] = useState(false);
  const [editing, setEditing] = useState(null); // { kind, item }

  const api = {
    isAdmin,
    openLogin: () => { if (!isAdmin) setLoginOpen(true); },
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
      {isAdmin && <AdminBar />}
      <AnimatePresence>
        {loginOpen && <LoginModal key="login" onClose={() => setLoginOpen(false)} />}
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
    <motion.div
      className="modal-bg"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        ref={boxRef}
        className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId}
        initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
      >
        <h3 id={titleId}>{title}</h3>
        {children}
      </motion.div>
    </motion.div>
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

function Editor({ kind, item, onClose }) {
  const { saveItem } = useContent();
  const schema = SCHEMAS[kind];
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
            value: form[f.key], required: f.required, placeholder: f.placeholder, autoFocus: i === 0,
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

function AdminBar() {
  const { logout } = useContent();
  return (
    <div className="admin-bar" role="status">
      <span><span className="pulse" /> Admin mode</span>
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
