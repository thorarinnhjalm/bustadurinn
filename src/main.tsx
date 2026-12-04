import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import * as Sentry from '@sentry/react';
import { logger } from './utils/logger';
import { initPerformanceMonitoring, markPerformance } from './utils/performance';
import { installFunnelErrorCapture } from './utils/funnel';
import { isDeferredAuthPath, loadAuthHandler } from './utils/authBootstrap';
import './styles/fonts.css'
import './index.css'
import App from './App.tsx'
import UpdateBanner from './components/UpdateBanner'

const pagePath = window.location.pathname.replace(/\/+$/, '');
const publicRecap = pagePath === '/arid/deila';
const recapPath = publicRecap || pagePath === '/arid';
const PublicAnnualRecapPage = lazy(() => import('./pages/PublicAnnualRecapPage'));

// Initialize Sentry
// Initialize Sentry only if DSN is present
// Never report from the local emulator e2e build.
const dsn = import.meta.env.VITE_USE_EMULATORS === 'true' ? undefined : import.meta.env.VITE_SENTRY_DSN;
if (dsn && !recapPath) {
  Sentry.init({
    dsn: dsn,
    environment: import.meta.env.MODE,
    // Setting this option to true will send default PII data to Sentry.
    // For example, automatic IP address collection on events
    sendDefaultPii: false, // Changed to false for privacy compliance
    integrations: [
      Sentry.browserTracingIntegration({
        traceFetch: true,
        traceXHR: true,
        enableLongTask: true,
        enableInp: true,
      }),
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
      }),
      Sentry.feedbackIntegration({
        colorScheme: 'light',
        autoInject: false, // Don't auto-inject, we have our own feedback widget
      }),
      Sentry.captureConsoleIntegration({
        levels: ['error', 'assert'],
      }),
    ],
    // Performance Monitoring
    tracesSampleRate: import.meta.env.MODE === 'production' ? 0.1 : 1.0,
    // Session Replay
    replaysSessionSampleRate: 0.1, // 10% of sessions
    replaysOnErrorSampleRate: 1.0, // 100% if an error occurs
    // Ignore common non-critical errors
    ignoreErrors: [
      'Non-Error promise rejection captured',
      'ResizeObserver loop limit exceeded',
      'ResizeObserver loop completed with undelivered notifications',
      'Network request failed',
      'Failed to fetch',
      'NetworkError',
      'Load failed',
      /Extension context invalidated/,
      /chrome-extension:/,
      /moz-extension:/,
    ],
    // Add release information if available
    release: import.meta.env.VITE_SENTRY_RELEASE,
    // Breadcrumb configuration
    beforeBreadcrumb(breadcrumb) {
      // Don't send console logs as breadcrumbs to reduce noise
      if (breadcrumb.category === 'console' && breadcrumb.level !== 'error') {
        return null;
      }
      return breadcrumb;
    },
    // Event filtering and sanitization
    beforeSend(event) {
      // Don't send events in development unless explicitly testing
      if (import.meta.env.MODE === 'development' && !window.location.pathname.includes('sentry-test')) {
        return null;
      }

      // Add user context if available (non-PII)
      const currentUser = localStorage.getItem('currentUser');
      if (currentUser) {
        try {
          const user = JSON.parse(currentUser);
          event.user = {
            id: user.uid,
            // Don't include email or other PII
          };
        } catch {
          // Ignore JSON parse errors
        }
      }

      return event;
    },
  });

  logger.debug('Sentry initialized', { environment: import.meta.env.MODE });
}

// Initialize performance monitoring
if (!recapPath) initPerformanceMonitoring();

// Record uncaught errors on signup/login/onboarding pages in funnel_events.
if (!recapPath) installFunnelErrorCapture();

// Force deploy check
// Register the merged Service Worker (Workbox app-shell precache + FCM
// background messages — see src/firebase-messaging-sw.js). Only registered in production
// builds: vite-plugin-pwa's injectManifest strategy runs at build time, so
// there is no generated worker to register during `vite dev`
// (devOptions.enabled: false in vite.config.ts).
if (!publicRecap && 'serviceWorker' in navigator && import.meta.env.PROD) {
  // Whether a worker was already in charge when this page loaded. On a first
  // ever visit there is none, and clientsClaim() fires controllerchange
  // immediately — reloading then would be a pointless flash.
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;

  // Set once the user has typed into / changed any form control in this page
  // load, so an update never wipes a half-filled booking, finance or settings form.
  let formTouched = false;
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t instanceof HTMLElement && t.matches('input, textarea, select')) formTouched = true;
  }, true);

  const reloadNow = () => window.location.reload();

  const showUpdateBanner = () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    createRoot(host).render(<UpdateBanner onReload={reloadNow} />);
    // The banner only appears because a form is in progress, so never reload
    // behind the user's back (e.g. when they switch apps to copy a number):
    // the page reloads only when they press "Endurhlaða".
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    // A newer worker just took over: the page is still running the previous
    // build's JS, so reload once to pick up the deployed version — unless the
    // user is in the middle of a form, in which case ask first.
    reloading = true;
    const active = document.activeElement;
    const formFocused = !!active && active.matches('input, textarea, select');
    // A hidden tab with no typed input has nothing to lose; one with typed
    // input keeps its form and shows the banner for when the user returns.
    const formInProgress = formTouched || (!document.hidden && formFocused);
    if (!formInProgress) {
      reloadNow();
    } else {
      showUpdateBanner();
    }
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/firebase-messaging-sw.js')
      .then(reg => logger.debug('SW registered:', reg))
      .catch(err => logger.warn('SW registration failed:', err));
  });
}

// Foreground FCM messages (otherwise silently dropped, since the service worker only
// handles background messages) are wired up by AuthBootstrap once Firebase has loaded.
// App routes start fetching AuthHandler (and with it Firebase) now, in parallel with
// React's first render; public marketing routes start it when the page is usable.
if (!publicRecap && !isDeferredAuthPath(window.location.pathname)) {
  void loadAuthHandler().catch(() => {});
}

// Mark when React starts rendering
markPerformance('react-render-start');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {publicRecap ? <Suspense fallback={<p role="status">Sæki ársuppgjörið…</p>}><PublicAnnualRecapPage /></Suspense> : <App />}
  </StrictMode>,
)

// Mark when React finishes initial render
setTimeout(() => markPerformance('react-render-end'), 0);
