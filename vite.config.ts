import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react-swc'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import type { Plugin } from 'vite'

// Keep public link metadata in the raw response for crawlers that don't run JS.
// The page shell is identical otherwise; the secret stays after # in the URL.
function recapShareShell(html: string): string {
  const url = 'https://www.bustadurinn.is/arid/deila'
  const title = 'Árið í bústaðnum'
  const description = 'Svona nýttum við bústaðinn á árinu. Opnaðu ársuppgjörið án innskráningar.'
  const image = 'https://www.bustadurinn.is/og-arsuppgjor-v1.jpg'
  const alt = 'Teiknað sumarhús við sólsetur. Árið í bústaðnum.'
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/\s*<meta\b[^>]*(?:property="og:[^"]+"|name="(?:twitter:[^"]+|description|keywords)")[^>]*>/g, '')
    .replace(/\s*<link\b[^>]*rel="canonical"[^>]*>/g, '')
    .replace(/<noscript>[\s\S]*?<\/noscript>/g, '')
    .replace('</head>', `
  <meta name="robots" content="noindex, nofollow, noarchive" />
  <meta name="referrer" content="no-referrer" />
  <meta name="description" content="${description}" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="is_IS" />
  <meta property="og:url" content="${url}" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:image" content="${image}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${alt}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${description}" />
  <meta name="twitter:image" content="${image}" />
  <meta name="twitter:image:alt" content="${alt}" />
</head>`)
    .replace('<div id="root">', '<div id="root"><noscript>Virkjaðu JavaScript til að opna ársuppgjörið.</noscript>')
}

/**
 * Emits the pristine Vite-built index.html a second time as `app-shell.html`.
 *
 * Why: scripts/prerender.js (postbuild) overwrites dist/index.html with the
 * prerendered landing page. index.html is therefore NOT a neutral SPA shell
 * any more, so everything that means "the empty shell" (the Vercel catch-all
 * rewrite in vercel.json, the service worker's navigation fallback, the
 * prerenderer's own local server) points at app-shell.html instead.
 *
 * Ordering: `generateBundle` with order 'post' runs after Vite's own HTML
 * plugin has emitted index.html, and well before vite-plugin-pwa builds the
 * service worker in closeBundle. So app-shell.html exists in dist/ when the
 * injectManifest globbing runs and is precached with a revision hash of its
 * real (final) content. It is never touched by the prerenderer.
 */
function appShellPlugin(): Plugin {
  return {
    name: 'bustadurinn:app-shell',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const index = bundle['index.html']
        if (!index || index.type !== 'asset') {
          this.error('app-shell: index.html was not emitted, cannot copy the shell')
        }
        this.emitFile({
          type: 'asset',
          fileName: 'app-shell.html',
          source: index.source,
        })
        const html = typeof index.source === 'string' ? index.source : new TextDecoder().decode(index.source)
        this.emitFile({
          type: 'asset',
          fileName: 'recap-share.html',
          source: recapShareShell(html),
        })
      },
    },
  }
}

/**
 * Adds <link rel="preload" as="font"> for the Latin subset of the self-hosted
 * Inter and Fraunces fonts (the two files every page paints text with), so the
 * browser fetches them in parallel with the CSS instead of after it has been
 * parsed. Hashed file names come from the bundle, never hard-coded. Latin-ext
 * is deliberately not preloaded: it is only fetched when a page uses a
 * character from its unicode-range. Runs for index.html, and app-shell.html
 * and the prerendered pages inherit the tags from it.
 */
function fontPreloadPlugin(): Plugin {
  return {
    name: 'bustadurinn:font-preload',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const bundle = ctx.bundle
        if (!bundle) return
        const fonts = Object.keys(bundle)
          .filter((f) => /(^|\/)(inter|fraunces)-latin-wght-normal-[\w-]+\.woff2$/.test(f))
          .sort()
        return fonts.map((fileName) => ({
          tag: 'link',
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${fileName}`, crossorigin: '' },
          injectTo: 'head-prepend' as const,
        }))
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    appShellPlugin(),
    fontPreloadPlugin(),
    VitePWA({
      // We already manage public/manifest.json + <link rel="manifest"> by
      // hand (see index.html) — don't let the plugin generate/inject its own.
      manifest: false,
      // FCM's getToken() looks up the service worker at this exact path by
      // default (see src/utils/pushNotifications.ts / firebase/messaging).
      // Keep the filename/scope unchanged so push notifications keep working
      // while we add app-shell precaching to the same worker.
      filename: 'firebase-messaging-sw.js',
      srcDir: 'src',
      strategies: 'injectManifest',
      injectManifest: {
        // src/firebase-messaging-sw.js imports firebase/app +
        // firebase/messaging/sw and workbox-precaching/workbox-routing —
        // bundle them into the SW. Note: vite-plugin-pwa resolves the SW
        // source at `srcDir/filename`, so the source file must share the
        // exact output filename below.
        injectionPoint: 'self.__WB_MANIFEST',
        // The manifest is generated during the Vite build, BEFORE the
        // postbuild prerender replaces dist/index.html with the prerendered
        // landing page. A precache entry for index.html would carry the
        // revision of the pre-prerender file while the server later serves
        // different bytes, so it is left out; navigations are bound to
        // app-shell.html instead (see src/firebase-messaging-sw.js), which is
        // never rewritten after the manifest is built.
        globIgnores: ['index.html', 'recap-share.html'],
        // Fonts are part of the shell: without the Latin-subset woff2 files the
        // offline app would fall back to system fonts. Latin-ext is left out on
        // purpose (only needed for rare non-Icelandic characters, +120 KiB).
        globPatterns: ['**/*.{js,wasm,css,html}', '**/*-latin-wght-normal-*.woff2'],
      },
      // We register the SW manually in src/main.tsx (kept close to the
      // existing FCM registration code) rather than via the plugin's
      // virtual:pwa-register module.
      injectRegister: false,
      devOptions: {
        // Keep dev simple: no SW / precaching while running `vite dev`.
        // FCM background messages aren't needed in local dev, and
        // injectManifest + dev-mode SW reloads are a common source of
        // stale-cache bugs. Build-only is enough for Phase 6.
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    minify: 'esbuild',
    sourcemap: true, // Enable source maps for better debugging
    target: 'es2020', // Target modern browsers only (no legacy polyfills)
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/storage'],
          'ui-vendor': ['lucide-react', 'date-fns'],
        },
        sourcemapExcludeSources: true, // Don't include source code in maps for security
      },
    },
  },
  esbuild: {
    drop: ['console', 'debugger'],  // Remove console.* and debugger in production
  },
  server: {
    proxy: {
      '/api': {
        target: 'https://bustadurinn.is',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
    exclude: ['node_modules/**', 'tests/e2e/**', 'tests/e2e-emulator/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'src/test/',
        '**/*.test.ts',
        '**/*.test.tsx',
        'src/utils/seedDemoData.ts',
      ],
    },
  },
})
