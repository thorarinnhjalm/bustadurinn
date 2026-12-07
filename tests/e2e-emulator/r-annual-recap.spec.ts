import type { VercelRequest, VercelResponse } from '@vercel/node';
import admin from 'firebase-admin';
import { test, expect, freshSeed, login, A, B, H1 } from './support/fixtures';
import { C, HOUSE_NAME, LAST_YEAR, PASSWORD } from './support/seed';
import { createAuthUser, setDoc } from './support/emulator';
import handler from '../../api/annual-recap';
import { recapOpenBucket, takeRecapOpenSlot } from '../../api/utils/annualRecapOpenLimit';

const base = 'http://127.0.0.1:5197';
const api = '/api/annual-recap';

async function handle(body: unknown, authorization?: string, ip?: string) {
  let code = 500, output: unknown;
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  const req = { method: 'POST', body, headers: { authorization, 'x-vercel-forwarded-for': ip }, socket: {} } as VercelRequest;
  const res = {
    setHeader(name: string, value: string) { headers[name] = value; return this; },
    status(value: number) { code = value; return this; },
    json(value: unknown) { output = value; },
  } as unknown as VercelResponse;
  await handler(req, res);
  return { status: code, headers, body: JSON.stringify(output) };
}

test('co-owner shares annual recap from dashboard; manager can revoke @mobile', async ({ page, browser }) => {
  // Use the actual Vercel handler and Admin SDK, but only with demo emulators.
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  if (!admin.apps.length) admin.initializeApp({ projectId: 'demo-bustadurinn' });
  await freshSeed();
  await page.addInitScript(() => localStorage.setItem('has_seen_walkthrough', 'true'));
  await setDoc(`houses/${H1}/bookings/recap-last-year`, {
    user_id: A.uid, user_name: A.name, type: 'personal',
    start: new Date(Date.UTC(LAST_YEAR, 11, 29)), end: new Date(Date.UTC(LAST_YEAR + 1, 0, 2)),
  });
  await setDoc(`houses/${H1}/shopping_list/waiting`, {
    item: 'Uppþvottalögur', checked: false, created_at: new Date(Date.UTC(LAST_YEAR, 0, 1)),
  });
  await createAuthUser(C.uid, C.email, PASSWORD, C.name);

  async function authHeader(email: string) {
    const response = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
    });
    if (!response.ok) throw new Error('Emulator sign-in failed');
    return 'Bearer ' + (await response.json()).idToken;
  }

  const read = { action: 'read', houseId: H1, year: LAST_YEAR };
  expect((await handle(read)).status).toBe(401);
  const outsider = await authHeader(C.email);
  expect((await handle(read, outsider)).status).toBe(403);
  expect((await handle({ ...read, action: 'publish' }, outsider)).status).toBe(403);
  const member = await authHeader(B.email);
  expect((await handle(read, member)).status).toBe(200);

  await page.route('**/api/annual-recap', async route => {
    const req = route.request();
    await route.fulfill(await handle(req.postDataJSON(), req.headers().authorization));
  });
  await login(page, B);
  await expect(page.getByRole('link', { name: /Árið í bústaðnum/ })).toBeVisible();
  await page.goto('/arbok?ar=' + LAST_YEAR);
  await expect(page.getByRole('group', { name: 'Bókaðar gistinætur' }).getByText('3', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Skoða ársuppgjör' }).click();
  await expect(page.getByLabel('Ár', { exact: true })).toHaveValue(String(LAST_YEAR));
  await expect(page.getByText(HOUSE_NAME, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Næsta spjald' }).click();
  await expect(page.getByRole('heading', { name: '3', exact: true })).toBeVisible();
  const music = page.getByRole('button', { name: 'Tónlist' });
  await music.click();
  await expect(music).toHaveAttribute('aria-pressed', 'true');
  await music.click();
  await expect(music).toHaveAttribute('aria-pressed', 'false');

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: /Sækja deilimynd/ }).click();
  expect((await downloading).suggestedFilename()).toBe(`arid-i-bustadnum-${LAST_YEAR}.png`);
  await page.getByRole('button', { name: 'Forskoða deiliútgáfu' }).click();
  await expect(page.getByText(HOUSE_NAME, { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Búa til deilihlekk' }).click();
  const input = page.getByLabel('Virki deilihlekkurinn');
  await expect(input).toHaveValue(/\/arid\/deila#[A-Za-z0-9_-]{43}$/);
  const url = await input.inputValue();
  const token = new URL(url).hash.slice(1);
  const memberRead = await handle(read, member);
  expect(JSON.parse(memberRead.body)).toMatchObject({ manager: false, token });
  expect(await page.getByRole('button', { name: 'Gera hlekk óvirkan' }).count()).toBe(0);
  expect((await handle({ ...read, action: 'revoke' }, member)).status).toBe(403);
  const manager = await authHeader(A.email);
  const repeatedPublish = await handle({ ...read, action: 'publish' }, manager);
  expect(repeatedPublish.status).toBe(200);
  expect(JSON.parse(repeatedPublish.body)).toEqual({ token });
  const anonymous = await browser.newContext({ baseURL: base });
  try {
    await anonymous.route('**/*', route => new URL(route.request().url()).origin === base ? route.fallback() : route.abort());
    let responseBody: string | undefined;
    await anonymous.route('**/api/annual-recap', async route => {
      expect(route.request().headers().authorization).toBeUndefined();
      expect(route.request().url()).toBe(base + api);
      const result = await handle(route.request().postDataJSON());
      expect(result.headers['Cache-Control']).toBe('private, no-store');
      responseBody = result.body;
      await route.fulfill(result);
    });
    const recipient = await anonymous.newPage();
    await recipient.goto(url);
    await expect(recipient.getByRole('heading', { name: String(LAST_YEAR), exact: true })).toBeVisible();
    expect(Object.keys(JSON.parse(responseBody!).recap).sort()).toEqual(['inProgress', 'nights', 'stays', 'waitingDays', 'year']);
    await expect(recipient.getByText(HOUSE_NAME, { exact: true })).toHaveCount(0);

    // Snapshot doesn't change with a later booking edit.
    await setDoc(`houses/${H1}/bookings/after-publish`, {
      user_id: A.uid, user_name: A.name, type: 'personal',
      start: new Date(Date.UTC(LAST_YEAR, 10, 28)), end: new Date(Date.UTC(LAST_YEAR, 10, 30)),
    });
    expect(JSON.parse((await handle({ action: 'open', token })).body).recap.nights).toBe(3);
    expect((await handle({ ...read, action: 'revoke' }, manager)).status).toBe(200);
    await recipient.reload();
    await expect(recipient.getByText('Þessi deilihlekkur er ekki virkur.')).toBeVisible();
  } finally {
    await anonymous.close();
  }
});

test('anonymous link reads keep the hourly limit without Redis', async () => {
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  if (!admin.apps.length) admin.initializeApp({ projectId: 'demo-bustadurinn' });
  await freshSeed();
  const ip = '192.0.2.19';
  const otherIp = '192.0.2.20';
  const now = Date.now();
  const bucket = recapOpenBucket({ headers: { 'x-vercel-forwarded-for': ip }, socket: {} as VercelRequest['socket'] });
  const ref = admin.firestore().collection('annual_recap_open_limits').doc(bucket);
  await ref.set({ requests: Array.from({ length: 59 }, () => now) });

  // Two requests race for the final slot. No fake token resolves to a recap.
  const open = { action: 'open', token: 'x'.repeat(43) };
  const results = await Promise.all([handle(open, undefined, ip), handle(open, undefined, ip)]);
  expect(results.map((reply) => reply.status).sort()).toEqual([404, 429]);
  expect(Number(results.find((reply) => reply.status === 429)?.headers['Retry-After'])).toBeGreaterThan(0);
  expect((await handle(open, undefined, otherIp)).status).toBe(404);
  expect((await handle({ ...open, token: 'bad-format' }, undefined, ip)).status).toBe(404);
  expect((await takeRecapOpenSlot(admin.firestore(), bucket, now + 3600000 + 60000)).allowed).toBe(true);
});
