import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import type { VercelRequest } from '@vercel/node';

const WINDOW_MS = 60 * 60 * 1000;
const MAX_REQUESTS = 60;
const COLLECTION = 'annual_recap_open_limits';

export function recapOpenBucket(req: Pick<VercelRequest, 'headers' | 'socket'>): string {
    // Prefer the address set by Vercel, not an arbitrary client header or the link key.
    const forwarded = req.headers['x-vercel-forwarded-for'];
    const address = (typeof forwarded === 'string' ? forwarded.split(',')[0] : req.socket?.remoteAddress)?.trim();
    // Bucket the address rather than storing it; a fixed key space also prevents
    // growth in the number of documents over time. Rare collisions share a limit.
    return address && isIP(address) ? createHash('sha256').update(address).digest('hex').slice(0, 4) : 'unknown';
}

export async function takeRecapOpenSlot(db: FirebaseFirestore.Firestore, bucket: string, now = Date.now()) {
    const ref = db.collection(COLLECTION).doc(bucket);
    return db.runTransaction(async (tx) => {
        const saved: unknown = (await tx.get(ref)).data()?.requests;
        const recent = Array.isArray(saved)
            ? saved.filter((stamp): stamp is number => Number.isSafeInteger(stamp) && stamp > now - WINDOW_MS)
            : [];
        if (recent.length >= MAX_REQUESTS) {
            return { allowed: false as const, retryAfter: Math.max(1, Math.ceil((Math.min(...recent) + WINDOW_MS - now) / 1000)) };
        }
        tx.set(ref, { requests: [...recent, now] });
        return { allowed: true as const };
    });
}
