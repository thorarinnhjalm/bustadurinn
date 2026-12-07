import { createHash, randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { computeAnnualRecap, FIRST_RECAP_YEAR, recapBookingWindow, toSharedRecap, type SharedRecap } from '../src/lib/annualRecap.js';
import { getAuthErrorResponse, requireAuth } from './utils/apiAuth.js';
import { getDb } from './utils/firebaseAdmin.js';
import { checkRateLimit, getAnnualRecapRateLimit, tryGetRateLimit } from './utils/ratelimit.js';
import { recapOpenBucket, takeRecapOpenSlot } from './utils/annualRecapOpenLimit.js';

const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const HOUSE_ID = /^[A-Za-z0-9_-]{1,128}$/;
const KEY_COLLECTION = 'annual_recap_links';
const validToken = (value: unknown): value is string => typeof value === 'string' && TOKEN.test(value);
const key = (token: string) => createHash('sha256').update(token).digest('hex');
const isMember = (house: FirebaseFirestore.DocumentData | undefined, uid: string) =>
    Array.isArray(house?.owner_ids) && house.owner_ids.includes(uid);

async function readRecap(house: FirebaseFirestore.DocumentReference, year: number, today: Date) {
    // Reuse the same bounds as Árbók and the existing (start, end) index.
    const { low, high } = recapBookingWindow(year, today);
    const [bookings, shopping] = await Promise.all([
        house.collection('bookings').where('start', '<', high).where('end', '>', low).orderBy('start')
            .select('start', 'end', 'start_date', 'end_date', 'user_id', 'user_name', 'type', 'status').get(),
        house.collection('shopping_list').orderBy('created_at', 'asc')
            .select('item', 'checked', 'created_at').get(),
    ]);
    return computeAnnualRecap(year, today, bookings.docs.map(doc => doc.data()), shopping.docs.map(doc => doc.data()));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'METHOD' });
    }

    try {
        const { action, houseId, year, token } = req.body ?? {};
        if (action === 'open') {
            if (!validToken(token)) return res.status(404).json({ error: 'LINK_NOT_FOUND' });
            const db = getDb();
            if (!db) return res.status(503).json({ error: 'UNAVAILABLE' });
            // Public reads still fail closed if the limiter is unavailable.
            // The Firestore transaction keeps this working without a second service.
            let limit: Awaited<ReturnType<typeof takeRecapOpenSlot>>;
            try {
                limit = await takeRecapOpenSlot(db, recapOpenBucket(req));
            } catch {
                console.error('annual-recap: anonymous rate limiter unavailable');
                return res.status(503).json({ error: 'UNAVAILABLE' });
            }
            if (!limit.allowed) {
                res.setHeader('Retry-After', String(limit.retryAfter));
                return res.status(429).json({ error: 'UNAVAILABLE' });
            }
            const link = (await db.collection(KEY_COLLECTION).doc(key(token)).get()).data();
            if (!link || !(await db.collection('houses').doc(link.houseId).get()).exists) {
                return res.status(404).json({ error: 'LINK_NOT_FOUND' });
            }
            const data: SharedRecap = link.data;
            // Return only individual allowlisted fields, including for older records.
            return res.status(200).json({ recap: {
                year: data.year, inProgress: data.inProgress, nights: data.nights, stays: data.stays,
                waitingDays: data.waitingDays,
            } });
        }

        if (!['read', 'publish', 'revoke'].includes(action)) return res.status(400).json({ error: 'INVALID' });
        let uid: string;
        try {
            uid = (await requireAuth(req)).uid;
        } catch (error) {
            const auth = getAuthErrorResponse(error as Error);
            return res.status(auth.status).json(auth.body);
        }
        const now = new Date();
        if (typeof houseId !== 'string' || !HOUSE_ID.test(houseId) || !Number.isInteger(year) ||
            year < FIRST_RECAP_YEAR || year > now.getUTCFullYear()) {
            return res.status(400).json({ error: 'INVALID' });
        }
        const limiter = tryGetRateLimit(getAnnualRecapRateLimit);
        if (limiter) {
            const limited = await checkRateLimit(limiter, 'uid:' + uid, { failOpen: true });
            if (!limited.allowed) return res.status(limited.error.status).json({ error: 'UNAVAILABLE' });
        }
        const db = getDb();
        if (!db) return res.status(503).json({ error: 'UNAVAILABLE' });
        const house = db.collection('houses').doc(houseId);
        const first = (await house.get()).data();
        if (!isMember(first, uid)) return res.status(403).json({ error: 'FORBIDDEN' });
        const manager = first?.manager_id === uid;
        const pointer = house.collection('annual_recap_private').doc(String(year));
        const links = db.collection(KEY_COLLECTION);

        if (action === 'read') {
            const [recap, pointerSnap] = await Promise.all([readRecap(house, year, now), pointer.get()]);
            const saved = pointerSnap.data()?.token;
            return res.status(200).json({ recap, manager, token: validToken(saved) ? saved : null });
        }
        if (action === 'revoke' && !manager) return res.status(403).json({ error: 'FORBIDDEN' });
        const data = action === 'publish' ? toSharedRecap(await readRecap(house, year, now)) : null;
        const issued = randomBytes(32).toString('base64url');
        const outcome = await db.runTransaction(async tx => {
            const [current, previous] = await Promise.all([tx.get(house), tx.get(pointer)]);
            // Recheck membership at commit time; only the manager may revoke.
            const currentHouse = current.data();
            if (!isMember(currentHouse, uid) || (action === 'revoke' && currentHouse?.manager_id !== uid)) return 'forbidden';
            const old = previous.data()?.token;
            if (data && validToken(old)) return old; // repeated clicks don't rotate a live link
            if (data) {
                tx.create(links.doc(key(issued)), { houseId, data });
                tx.set(pointer, { token: issued });
                return issued;
            }
            if (validToken(old)) tx.delete(links.doc(key(old)));
            tx.delete(pointer);
            return null;
        });
        if (outcome === 'forbidden') return res.status(403).json({ error: 'FORBIDDEN' });
        return res.status(200).json({ token: outcome });
    } catch {
        // Don't log the request body or link token.
        console.error('annual-recap: request failed');
        return res.status(500).json({ error: 'UNAVAILABLE' });
    }
}
