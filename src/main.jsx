/**
 * Application entry point.
 * Loads modular CSS layers in cascade order, mounts React ErrorBoundary, and
 * registers the offline service worker in production builds.
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/tokens.css';
import './styles/base.css';
import './styles/aero.css';
import './styles/components.css';
import './styles/charts.css';
import './styles/responsive.css';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, details) {
    console.error('Well Spent could not render:', error, details);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeContent: 'center',
          padding: 24,
          fontFamily: 'system-ui, sans-serif',
          background: '#070a10',
          color: '#f4f7fc',
          gap: 12,
        }}
        role="alert"
      >
        <h1 style={{ margin: 0 }}>Well Spent could not open</h1>
        <p style={{ margin: 0, color: '#909db4' }}>Your saved data is still safe in this browser.</p>
        <pre style={{ maxWidth: 520, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: '#ff4769' }}>
          {this.state.error.message}
        </pre>
        <button
          type="button"
          onClick={() => location.reload()}
          style={{
            padding: '10px 16px',
            borderRadius: 10,
            background: '#2b7fff',
            color: '#fff',
            border: 0,
            fontWeight: 600,
            width: 'fit-content',
          }}
        >
          Reload
        </button>
      </main>
    );
  }
}

createRoot(document.getElementById('root')).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);

if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    try {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(console.warn);
    } catch (error) {
      console.warn('Offline support could not start:', error);
    }
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then(registrations => registrations.forEach(reg => reg.unregister()))
      .catch(console.warn);
  }
}
