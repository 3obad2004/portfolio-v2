import { createRoot } from 'react-dom/client';
import { LazyMotion, MotionConfig } from 'motion/react';
import { Analytics } from '@vercel/analytics/react';
import { App } from './App.jsx';
import { RouterProvider } from './router.jsx';
import { ContentProvider } from './content.jsx';
import { AdminProvider } from './Admin.jsx';
import './style.css';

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
