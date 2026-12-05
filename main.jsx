import React from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { App } from './App.jsx';
import { RouterProvider } from './router.jsx';
import { ContentProvider } from './content.jsx';
import { AdminProvider } from './Admin.jsx';
import './style.css';

createRoot(document.getElementById('root')).render(
  // reducedMotion="user": Motion animations respect the OS "reduce motion" setting.
  <MotionConfig reducedMotion="user">
    <RouterProvider>
      <ContentProvider>
        <AdminProvider>
          <App />
        </AdminProvider>
      </ContentProvider>
    </RouterProvider>
  </MotionConfig>,
);
