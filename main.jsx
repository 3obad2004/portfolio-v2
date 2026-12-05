import { createRoot } from 'react-dom/client';
import { LazyMotion, MotionConfig } from 'motion/react';
import { Analytics } from '@vercel/analytics/react';
import { App } from './App.jsx';
import { RouterProvider } from './router.jsx';
import { ContentProvider } from './content.jsx';
import { AdminProvider } from './Admin.jsx';
import './style.css';

// After a new deploy, a tab that was already open may ask for old code files
// that no longer exist. Reload once to pick up the new version instead of breaking.
window.addEventListener('vite:preloadError', (e) => {
  const last = Number(sessionStorage.getItem('reloadedForUpdate') || 0);
  if (Date.now() - last < 30_000) return; // don't loop
  e.preventDefault();
  sessionStorage.setItem('reloadedForUpdate', String(Date.now()));
  window.location.reload();
});

createRoot(document.getElementById('root')).render(
  // reducedMotion="user": Motion animations respect the OS "reduce motion" setting.
  // LazyMotion: animation features load in a separate chunk after first paint;
  // strict makes sure no full-size <motion.*> component sneaks back in.
  <LazyMotion features={() => import('./motion-features.js').then((r) => r.default)} strict>
  <MotionConfig reducedMotion="user">
    <RouterProvider>
      <ContentProvider>
        <AdminProvider>
          <App />
          <Analytics />
        </AdminProvider>
      </ContentProvider>
    </RouterProvider>
  </MotionConfig>
  </LazyMotion>,
);
