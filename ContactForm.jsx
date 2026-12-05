import { useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { Icons } from './ui.jsx';
import { play } from './sound.js';
import { useT } from './i18n.jsx';

// Send a message straight from the site (stored for the admin's inbox).
export function ContactForm() {
  const [f, setF] = useState({ name: '', email: '', message: '', website: '' });
  const [state, setState] = useState('idle'); // idle | sending | sent
  const [err, setErr] = useState('');
  const { t } = useT();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setState('sending'); setErr('');
    try {
      const r = await fetch('/api/message', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Could not send. Please email me instead.');
      setState('sent'); play('success');
    } catch (e2) {
      setErr(e2.message); setState('idle'); play('error');
    }
  }

  return (
    <div className="contact-form">
      <AnimatePresence mode="wait" initial={false}>
        {state === 'sent' ? (
          <m.div key="sent" className="sent" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} role="status">
            <span className="sent-ic">✓</span>
            <h3>{t('Message received')}</h3>
            <p>{t("Thanks! I'll get back to you at")} <bdi>{f.email}</bdi></p>
            <button className="btn" onClick={() => { setF({ name: '', email: '', message: '', website: '' }); setState('idle'); }}>{t('Send another')}</button>
          </m.div>
        ) : (
          <m.form key="form" className="form" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="form-row">
              <label>{t('Name')}<input value={f.name} onChange={set('name')} required maxLength={100} autoComplete="name" /></label>
              <label>{t('Email')}<input type="email" value={f.email} onChange={set('email')} required maxLength={254} autoComplete="email" /></label>
            </div>
            <label>{t('Message')}<textarea rows={5} value={f.message} onChange={set('message')} required minLength={10} maxLength={3000} placeholder={t('Tell me about the role or the project...')} /></label>
            {/* Honeypot: hidden from people, bots fill it in. */}
            <label className="hp" aria-hidden="true">Website<input tabIndex={-1} value={f.website} onChange={set('website')} autoComplete="off" /></label>
            {err && <p className="err">{err}</p>}
            <button className="btn primary" disabled={state === 'sending'}><Icons.send />{state === 'sending' ? t('Sending...') : t('Send message')}</button>
          </m.form>
        )}
      </AnimatePresence>
    </div>
  );
}
