import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { clearRetiredCredentials } from './services/accountCache';
import './index.css';
import './components/layout/mobileGlass.css';

clearRetiredCredentials();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
