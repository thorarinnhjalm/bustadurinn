/**
 * Post-build sanity check for the shell / prerender / service worker / Vercel
 * wiring. Run after `npm run build`:  node scripts/verify-dist.js
 * Exits non-zero if any assertion fails.
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectHashes } from './csp-hashes.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
let failed = 0;

function check(name, ok, detail = '') {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? ` -- ${detail}` : ''}`);
    if (!ok) failed++;
}
const read = (p) => readFileSync(p, 'utf8');
function walk(dir) {
    return readdirSync(dir).flatMap((n) => {
        const p = join(dir, n);
        return statSync(p).isDirectory() ? walk(p) : [p];
    });
}
const entryScript = (html) => (html.match(/<script[^>]+type="module"[^>]+src="(\/assets\/[^"]+\.js)"/) || [])[1];

const shellPath = join(DIST, 'app-shell.html');
const indexPath = join(DIST, 'index.html');
check('dist/app-shell.html exists', existsSync(shellPath));
check('dist/index.html exists', existsSync(indexPath));
if (!existsSync(shellPath) || !existsSync(indexPath)) process.exit(1);

const shell = read(shellPath);
const index = read(indexPath);

// Landing-only markers: the shell's #root is empty (its only <h1> lives in a
// <noscript> fallback), the prerendered page has a rendered <h1> in the body.
const stripNoscript = (html) => html.replace(/<noscript[\s\S]*?<\/noscript>/g, '');
const rootStart = (html) => stripNoscript(html).split('<div id="root">')[1] ?? '';
check('shell has no rendered <h1> outside <noscript>', !/<h1[\s>]/.test(stripNoscript(shell)));
check('shell #root has no element children', !/^\s*<[a-z]/i.test(rootStart(shell)), rootStart(shell).slice(0, 80));
check('dist/index.html is prerendered (rendered <h1> outside <noscript>)', /<h1[\s>]/.test(stripNoscript(index)));
check('shell and index.html differ', shell !== index);

// Same hashed entry script everywhere.
const shellEntry = entryScript(shell);
check('shell references a hashed entry script', !!shellEntry, String(shellEntry));
const prerendered = walk(DIST).filter((p) => p.endsWith('index.html'));
const mismatched = prerendered.filter((p) => entryScript(read(p)) !== shellEntry);
check(`all ${prerendered.length} prerendered HTML files use the shell's entry script`, mismatched.length === 0, mismatched.join(', '));

// Service worker precache manifest.
const swPath = join(DIST, 'firebase-messaging-sw.js');
check('service worker exists', existsSync(swPath));
const sw = existsSync(swPath) ? read(swPath) : '';
check('SW precache manifest contains app-shell.html', /"url"\s*:\s*"app-shell\.html"|url\s*:\s*"app-shell\.html"/.test(sw));
check('SW precache manifest does NOT contain index.html', !/"url"\s*:\s*"index\.html"/.test(sw));
check('SW navigation fallback is bound to app-shell.html', /\(\s*"app-shell\.html"\s*\)\s*,\s*\{\s*denylist/.test(sw));
check('SW still wires FCM background messages', /onBackgroundMessage/.test(sw) || /showNotification/.test(sw));

// vercel.json.
// VERCEL_JSON can point at an alternative file (used to test the CSP drift check).
const vercel = JSON.parse(read(process.env.VERCEL_JSON || join(ROOT, 'vercel.json')));
const fallback = vercel.rewrites.find((r) => r.source.includes('(?!api'));
check('vercel.json fallback destination equals /app-shell.html', fallback?.destination === '/app-shell.html', String(fallback?.destination));
check('fallback target exists in dist', existsSync(join(DIST, fallback?.destination?.slice(1) ?? '__none__')));

// Link previews must be readable with no JS and must never include a house's data.
const recapShellPath = join(DIST, 'recap-share.html');
check('recap share shell exists', existsSync(recapShellPath));
const recapShell = existsSync(recapShellPath) ? read(recapShellPath) : '';
const recapImage = 'https://www.bustadurinn.is/og-arsuppgjor-v1.jpg';
check('recap uses the same app entry script', !!shellEntry && entryScript(recapShell) === shellEntry);
check('recap HTML has a dedicated, single OG title, image and description', [
    ['title', 'Árið í bústaðnum'],
    ['image', recapImage],
    ['description', 'Svona nýttum við bústaðinn á árinu. Opnaðu ársuppgjörið án innskráningar.'],
].every(([property, value]) => {
    const tags = [...recapShell.matchAll(new RegExp(`<meta property="og:${property}" content="([^"]+)"`, 'g'))];
    return tags.length === 1 && tags[0][1] === value;
}));
const imagePath = join(DIST, 'og-arsuppgjor-v1.jpg');
check('recap OG image exists as a JPEG', existsSync(imagePath) && readFileSync(imagePath).subarray(0, 3).equals(Buffer.from([255, 216, 255])));
check('noindex and no-referrer in recap HTML', recapShell.includes('name="robots" content="noindex, nofollow, noarchive"') && recapShell.includes('name="referrer" content="no-referrer"'));
check('no Facebook tracking request in recap noscript', !recapShell.includes('www.facebook.com/tr?'));
const matches = (source, path) => new RegExp(`^${source}$`).test(path);
check('recap rewrites come before the shell fallback', ['/arid/deila', '/arid/deila/'].every((path) => vercel.rewrites.find(({ source }) => matches(source, path))?.destination === '/recap-share.html'));
check('recap route and output get noindex and no-referrer headers', ['/arid/deila', '/arid/deila/', '/recap-share.html'].every((path) =>
    vercel.headers.some(({ source, headers }) => matches(source, path) &&
        headers.some(({ key, value }) => key === 'X-Robots-Tag' && value.startsWith('noindex')) &&
        headers.some(({ key, value }) => key === 'Referrer-Policy' && value === 'no-referrer'))));


// CSP report-only policy: every executable inline script must be hashed in it, and its
// script-src must stay free of 'unsafe-inline' / 'unsafe-eval'. See docs/engineering/CSP.md.
const globalHeaders = vercel.headers?.find((h) => h.source === '/(.*)')?.headers ?? [];
const cspRo = globalHeaders.find((h) => h.key === 'Content-Security-Policy-Report-Only')?.value ?? '';
check('vercel.json sends Content-Security-Policy-Report-Only', cspRo !== '');
const roScriptSrc = (cspRo.split(';').map((d) => d.trim()).find((d) => d.startsWith('script-src ')) ?? '');
check("report-only script-src has no 'unsafe-inline' / 'unsafe-eval'", roScriptSrc !== '' && !/'unsafe-(inline|eval)'/.test(roScriptSrc), roScriptSrc.slice(0, 80));
check('report-only policy has report-uri /api/csp-report', /report-uri \/api\/csp-report/.test(cspRo));
let unhashed = 0;
for (const [hash, { text, files }] of collectHashes(DIST)) {
    if (cspRo.includes(hash)) continue;
    unhashed++;
    check(`inline script in ${files[0]}${files.length > 1 ? ` (+${files.length - 1} more)` : ''} is hashed in the report-only CSP`, false,
        `"${text.trim().slice(0, 60).replace(/\s+/g, ' ')}" -> add ${hash} to script-src of Content-Security-Policy-Report-Only in vercel.json (node scripts/csp-hashes.js --header prints them all)`);
}
if (!unhashed) check('all executable inline scripts are hashed in the report-only CSP', true);

// No duplicated third-party tags in prerendered output.
const count = (s, re) => (s.match(re) || []).length;
for (const p of prerendered) {
    const html = read(p);
    const rel = p.slice(DIST.length + 1);
    const g = count(html, /<script[^>]+src="[^"]*gtag\/js/g);
    const f = count(html, /<script[^>]+src="[^"]*fbevents\.js/g);
    check(`${rel}: <=1 gtag/js tag (${g}), <=1 fbevents.js tag (${f})`, g <= 1 && f <= 1);
}
const withTags = prerendered.filter((p) => /<script[^>]+src="[^"]*(gtag\/js|fbevents\.js)/.test(read(p)));
check('no prerendered file has a baked-in gtag/fbevents tag', withTags.length === 0, withTags.join(', '));

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
