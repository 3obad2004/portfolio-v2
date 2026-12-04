import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';
import { RouterProvider } from './router.jsx';
import { ContentProvider } from './content.jsx';
import { AdminProvider } from './Admin.jsx';
import './style.css';

createRoot(document.getElementById('root')).render(
  <RouterProvider>
    <ContentProvider>
      <AdminProvider>
        <App />
      </AdminProvider>
    </ContentProvider>
  </RouterProvider>,
);
