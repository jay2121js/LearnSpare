import '@fontsource-variable/dm-sans/index.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom'; // ✅ Import

import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      {' '}
      {/* ✅ Wrap your app */}
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
