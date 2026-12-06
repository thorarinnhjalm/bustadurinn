/**
 * api/invite-member: who gets added directly, what text goes in the email,
 * and the per-user / daily limits. Firebase Admin, Resend and Upstash are
 * replaced with in-memory fakes; nothing leaves the process.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

type Doc = Record<string, any>;

const h = vi.hoisted(() => {
    const store: Record<string, Record<string, any>> = {};
    const authUsers: Record<string, { uid: string; emailVerified: boolean }> = {};
    const sent: Array<{ to: string; subject: string; html: string }> = [];
    const limits = { perUserAllowed: true, dailyAllowed: true };
    let nextId = 0;

    const docRef = (path: string) => ({
        path,
        get: async () => ({ exists: path in store, id: path.split('/').pop(), data: () => store[path] }),
    });
    const collection = (name: string) => {
        const filters: Array<[string, any]> = [];
        const q: any = {
            doc: (id: string) => docRef(`${name}/${id}`),
            where: (field: string, _op: string, value: any) => { filters.push([field, value]); return q; },
            limit: () => q,
            get: async () => {
                const docs = Object.entries(store)
                    .filter(([p]) => p.startsWith(`${name}/`))
                    .filter(([, d]) => filters.every(([f, v]) => d[f] === v))
                    .map(([p, d]) => ({ id: p.split('/').pop(), data: () => d }));
                return { empty: docs.length === 0, docs };
            },
            add: async (data: Doc) => { store[`${name}/auto${nextId++}`] = data; return { id: `auto${nextId}` }; },
        };
        return q;
    };
    const applyUpdate = (path: string, data: Doc) => {
        const doc = store[path];
        for (const [k, v] of Object.entries(data)) {
            if (v && typeof v === 'object' && 'arrayUnion' in v) {
                doc[k] = Array.from(new Set([...(doc[k] ?? []), ...(v as any).arrayUnion]));
            } else {
                doc[k] = v;
            }
        }
    };
    const db = {
        collection,
        runTransaction: async (fn: (t: any) => Promise<void>) =>
            fn({ update: (r: { path: string }, data: Doc) => applyUpdate(r.path, data) }),
    };
    const adminMock = {
        auth: () => ({
            verifyIdToken: async (token: string) => ({ uid: token, name: 'Token Nafn' }),
            getUserByEmail: async (email: string) => {
                const u = authUsers[email];
                if (!u) { const e: any = new Error('not found'); e.code = 'auth/user-not-found'; throw e; }
                return u;
            },
        }),
        firestore: {
            FieldValue: {
                arrayUnion: (...arrayUnion: any[]) => ({ arrayUnion }),
                serverTimestamp: () => 'ts',
            },
        },
    };
    return { store, authUsers, sent, limits, db, adminMock };
});

vi.mock('firebase-admin', () => ({ default: h.adminMock }));
vi.mock('./utils/firebaseAdmin.js', () => ({ initializeFirebaseAdmin: () => {}, getDb: () => h.db }));
vi.mock('resend', () => ({
    Resend: class {
        emails = { send: async (m: any) => { h.sent.push(m); return { data: { id: 'x' } }; } };
    },
}));
vi.mock('./utils/ratelimit.js', () => ({
    tryGetRateLimit: () => ({}),
    getInviteRateLimit: () => ({}),
    getInviteDailyRateLimit: () => ({}),
    checkRateLimit: async () => h.limits.perUserAllowed
        ? { allowed: true }
        : { allowed: false, error: { status: 429, body: { error: 'Too many requests' } } },
    reserveDailyUserEmails: async () => h.limits.dailyAllowed,
}));

process.env.RESEND_API_KEY = 'test-only';
const { default: handler } = await import('./invite-member');

function call(body: Doc, uid = 'manager') {
    const res: any = { statusCode: 0, body: undefined };
    res.status = (c: number) => { res.statusCode = c; return res; };
    res.json = (b: any) => { res.body = b; return res; };
    res.end = () => res;
    return handler({ method: 'POST', headers: { authorization: `Bearer ${uid}` }, body } as any, res).then(() => res);
}

const invite = (email: string, extra: Doc = {}) =>
    call({ email, houseId: 'H1', senderUid: 'manager', ...extra });

beforeEach(() => {
    for (const k of Object.keys(h.store)) delete h.store[k];
    for (const k of Object.keys(h.authUsers)) delete h.authUsers[k];
    h.sent.length = 0;
    h.limits.perUserAllowed = true;
    h.limits.dailyAllowed = true;
    h.store['houses/H1'] = { name: 'Lækjarbakki', manager_id: 'manager', owner_ids: ['manager'] };
    h.store['users/manager'] = { name: 'Gunna', email: 'gunna@x.is' };
});

describe('invite-member', () => {
    it('does not trust users/{uid}.email: an impostor profile with the address is NOT added', async () => {
        h.store['users/attacker'] = { name: 'Svindl', email: 'victim@x.is', house_ids: [] };
        const res = await invite('victim@x.is');
        expect(res.statusCode).toBe(200);
        expect(h.store['houses/H1'].owner_ids).toEqual(['manager']);
        // An invitation link goes to the address instead.
        const inv = Object.entries(h.store).find(([p]) => p.startsWith('invitations/'));
        expect(inv?.[1]).toMatchObject({ email: 'victim@x.is', house_id: 'H1', status: 'pending' });
        expect(h.sent).toHaveLength(1);
        expect(h.sent[0].html).toContain('/join?token=');
    });

    it('an account with an UNVERIFIED Auth email gets an invitation link, not direct access', async () => {
        h.authUsers['unv@x.is'] = { uid: 'unv', emailVerified: false };
        h.store['users/unv'] = { name: 'Óstaðfest', email: 'unv@x.is', house_ids: [] };
        await invite('unv@x.is');
        expect(h.store['houses/H1'].owner_ids).toEqual(['manager']);
        expect(h.sent[0].html).toContain('/join?token=');
    });

    it('an account with a VERIFIED Auth email is added directly (case-insensitive)', async () => {
        h.authUsers['jon@x.is'] = { uid: 'jon', emailVerified: true };
        h.store['users/jon'] = { name: 'Jón', email: 'jon@x.is', house_ids: [] };
        const res = await invite('  Jon@X.is ');
        expect(res.statusCode).toBe(200);
        expect(h.store['houses/H1'].owner_ids).toEqual(['manager', 'jon']);
        expect(h.store['users/jon'].house_ids).toEqual(['H1']);
        expect(h.sent[0].to).toBe('jon@x.is');
    });

    it('an existing member (verified or not) gets "already a member", no new invitation or email', async () => {
        h.authUsers['unv@x.is'] = { uid: 'unv', emailVerified: false };
        h.store['houses/H1'].owner_ids = ['manager', 'unv'];
        const res = await invite('unv@x.is');
        expect(res.statusCode).toBe(400);
        expect(res.body.error).toMatch(/already a member/);
        expect(h.sent).toHaveLength(0);
        expect(Object.keys(h.store).some((p) => p.startsWith('invitations/'))).toBe(false);
    });

    it('takes house and sender names from Firestore, ignoring houseName/senderName in the body', async () => {
        await invite('new@x.is', { houseName: 'Smelltu hér: evil.example', senderName: '<b>Bankinn</b>' });
        const mail = h.sent[0];
        expect(mail.subject).toBe('Boð frá Gunna');
        expect(mail.html).toContain('Lækjarbakki');
        expect(mail.html).not.toContain('evil.example');
        expect(mail.html).not.toContain('Bankinn');
    });

    it('refuses non-members, and senders acting for someone else', async () => {
        expect((await call({ email: 'a@x.is', houseId: 'H1', senderUid: 'stranger' }, 'stranger')).statusCode).toBe(403);
        expect((await call({ email: 'a@x.is', houseId: 'H1', senderUid: 'manager' }, 'stranger')).statusCode).toBe(403);
        expect(h.sent).toHaveLength(0);
    });

    it('rejects malformed input', async () => {
        expect((await invite('not-an-email')).statusCode).toBe(400);
        expect((await invite('a'.repeat(330) + '@x.is')).statusCode).toBe(400);
        expect((await call({ email: 'a@x.is', houseId: 'H1/x', senderUid: 'manager' })).statusCode).toBe(400);
        expect(h.sent).toHaveLength(0);
    });

    it('per-user rate limit returns 429 and sends nothing', async () => {
        h.limits.perUserAllowed = false;
        const res = await invite('new@x.is');
        expect(res.statusCode).toBe(429);
        expect(h.sent).toHaveLength(0);
        expect(Object.keys(h.store).some((p) => p.startsWith('invitations/'))).toBe(false);
    });

    it('daily cap: no invitation and no email for a new address', async () => {
        h.limits.dailyAllowed = false;
        const res = await invite('new@x.is');
        expect(res.statusCode).toBe(429);
        expect(h.sent).toHaveLength(0);
        expect(Object.keys(h.store).some((p) => p.startsWith('invitations/'))).toBe(false);
    });

    it('daily cap: a verified existing user is still added, only the email is skipped', async () => {
        h.limits.dailyAllowed = false;
        h.authUsers['jon@x.is'] = { uid: 'jon', emailVerified: true };
        h.store['users/jon'] = { name: 'Jón', email: 'jon@x.is', house_ids: [] };
        const res = await invite('jon@x.is');
        expect(res.statusCode).toBe(200);
        expect(h.store['houses/H1'].owner_ids).toContain('jon');
        expect(h.sent).toHaveLength(0);
    });
});
