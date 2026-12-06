import { Resend } from 'resend';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import * as crypto from 'crypto';
import { initializeFirebaseAdmin, getDb } from './utils/firebaseAdmin.js';
import admin from 'firebase-admin';
import { checkRateLimit, getInviteDailyRateLimit, getInviteRateLimit, reserveDailyUserEmails, tryGetRateLimit } from './utils/ratelimit.js';

// Initialize Firebase Admin
initializeFirebaseAdmin();
const db = getDb()!;

// Inline auth functions to avoid module resolution issues
async function requireAuth(req: VercelRequest) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new Error('UNAUTHORIZED: Missing or invalid authorization header');
    }
    const token = authHeader.split('Bearer ')[1];
    try {
        const decodedToken = await admin.auth().verifyIdToken(token);
        return decodedToken;
    } catch {
        throw new Error('UNAUTHORIZED: Invalid or expired token');
    }
}

function getAuthErrorResponse(error: Error): { status: number; body: any } {
    if (error.message.startsWith('UNAUTHORIZED')) {
        return { status: 401, body: { error: 'Unauthorized', message: 'Authentication required' } };
    }
    if (error.message.startsWith('FORBIDDEN')) {
        return { status: 403, body: { error: 'Forbidden', message: 'Insufficient permissions' } };
    }
    console.error('Auth error:', error);
    return { status: 500, body: { error: 'Internal server error' } };
}

// Lazy init Resend
let resend: Resend | null = null;

function initResend() {
    if (!resend) {
        if (!process.env.RESEND_API_KEY) {
            throw new Error('Missing RESEND_API_KEY environment variable');
        }
        resend = new Resend(process.env.RESEND_API_KEY);
    }
    return resend;
}

/**
 * 🔒 SECURITY: Escape HTML entities to prevent XSS injection.
 */
function escapeHtml(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
    try {
        console.log('🔍 invite-member v2 - Start', { method: req.method, hasAuth: !!req.headers.authorization });

        // Handle Preflight (CORS)
        if (req.method === 'OPTIONS') {
            return res.status(200).end();
        }

        if (req.method !== 'POST') {
            return res.status(405).json({ error: 'Method not allowed' });
        }

        // Initialize Resend
        console.log('🔍 Initializing Resend...');
        const resendClient = initResend();
        console.log('✅ Resend initialized');

        // 🔒 SECURITY: Require authentication
        console.log('🔍 Authenticating request...');
        let authenticatedUser;
        try {
            authenticatedUser = await requireAuth(req);
            console.log('✅ Auth success:', authenticatedUser.uid);
        } catch (authError: any) {
            console.error('❌ Auth Error:', authError);
            const errorResponse = getAuthErrorResponse(authError);
            return res.status(errorResponse.status).json(errorResponse.body);
        }

        // houseName/senderName in the body are ignored: the email uses the house
        // and profile names stored in Firestore (still chosen by users, at most
        // 100 characters each, HTML-escaped), limited by the rate limits below.
        const { email, houseId, senderUid } = req.body || {};
        console.log('🔍 Request body:', { houseId, senderUid });

        // Constant base URL for links (never derived from request headers)
        const baseUrl = 'https://www.bustadurinn.is';

        if (!email || !houseId || !senderUid) {
            return res.status(400).json({ error: 'Missing required fields' });
        }
        if (typeof email !== 'string' || email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
            typeof houseId !== 'string' || houseId.length > 128 || houseId.includes('/')) {
            return res.status(400).json({ error: 'Invalid input' });
        }

        // 🔒 SECURITY: Verify the authenticated user is the one sending the invite
        if (authenticatedUser.uid !== senderUid) {
            console.warn(`Forbidden: Token UID ${authenticatedUser.uid} !== Sender UID ${senderUid}`);
            return res.status(403).json({ error: 'Forbidden: Cannot send invites on behalf of another user' });
        }

        // 🔒 SECURITY: Verify user has permission to invite to this house
        const houseDoc = await db.collection('houses').doc(houseId).get();
        if (!houseDoc.exists) {
            return res.status(404).json({ error: 'House not found' });
        }

        const houseData = houseDoc.data();
        const owners = houseData?.owner_ids || [];
        const isOwner = owners.includes(senderUid);
        const isManager = houseData?.manager_id === senderUid;

        if (!isOwner && !isManager) {
            console.warn(`Forbidden: User ${senderUid} is not owner/manager of ${houseId}.`);
            return res.status(403).json({ error: 'Forbidden: Only house owners/managers can invite members' });
        }

        // 🔒 Rate limit per sender (fail open when Redis is unavailable, like other signed-in routes)
        for (const getter of [getInviteRateLimit, getInviteDailyRateLimit]) {
            const limiter = tryGetRateLimit(getter);
            if (!limiter) continue;
            const rl = await checkRateLimit(limiter, senderUid, { failOpen: true });
            if (!rl.allowed) {
                return res.status(rl.error.status).json(rl.error.body);
            }
        }

        const houseName: string = typeof houseData?.name === 'string' && houseData.name.trim()
            ? houseData.name.trim().slice(0, 100) : 'sumarbústað';
        const senderSnap = await db.collection('users').doc(senderUid).get();
        const senderDocName = senderSnap.data()?.name;
        const senderName: string = (typeof senderDocName === 'string' && senderDocName.trim()
            ? senderDocName.trim()
            : (typeof authenticatedUser.name === 'string' && authenticatedUser.name.trim() ? authenticatedUser.name.trim() : 'Eigandi')
        ).slice(0, 100);

        const targetEmail = email.trim().toLowerCase();

        // 1. Find an existing account by its Firebase Auth email, never by the
        // profile doc (users/{uid}.email). Only a VERIFIED address is added
        // directly; otherwise an invitation link goes to the mailbox, so only
        // whoever reads that mailbox can join.
        let existingUid: string | null = null;
        try {
            const authUser = await admin.auth().getUserByEmail(targetEmail);
            if (owners.includes(authUser.uid)) {
                return res.status(400).json({ error: 'User is already a member of this house.' });
            }
            if (authUser.emailVerified) existingUid = authUser.uid;
        } catch (lookupError: any) {
            if (lookupError?.code !== 'auth/user-not-found') throw lookupError;
        }
        const existingUserDoc = existingUid ? await db.collection('users').doc(existingUid).get() : null;

        if (existingUid && existingUserDoc?.exists) {
            const userId = existingUid;
            const userData = existingUserDoc.data() || {};

            await db.runTransaction(async (t: any) => {
                const houseRef = db!.collection('houses').doc(houseId);
                const userRef = db!.collection('users').doc(userId);

                t.update(houseRef, {
                    owner_ids: admin.firestore.FieldValue.arrayUnion(userId)
                });
                t.update(userRef, {
                    house_ids: admin.firestore.FieldValue.arrayUnion(houseId)
                });
            });

            // Send "Added" Email - Sanitize all user-controlled data
            const sanitizedHouseName = escapeHtml(houseName);
            const sanitizedUserName = escapeHtml(typeof userData.name === 'string' && userData.name ? userData.name : 'vinur');
            const sanitizedSenderName = escapeHtml(senderName);

            const subject = `Þér hefur verið bætt við ${sanitizedHouseName}`;
            const html = `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                    <h2 style="color: #333;">Hæ ${sanitizedUserName}!</h2>
                    <p style="font-size: 16px; color: #555;">
                        <strong>${sanitizedSenderName}</strong> hefur bætt þér við sem meðeiganda í <strong>${sanitizedHouseName}</strong> á Bústaðurinn.is.
                    </p>
                    <div style="margin: 30px 0;">
                        <a href="${baseUrl}/dashboard" style="background-color: #e8b058; color: #1a1a1a; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                            Fara í Bústaðurinn.is
                        </a>
                    </div>
                </div>
            `;

            // The member is added either way; past the daily cap only the email is skipped.
            if (!(await reserveDailyUserEmails(1))) {
                return res.status(200).json({ success: true, message: 'Existing user added (daily email limit reached, not notified).' });
            }

            await resendClient.emails.send({
                from: 'Bústaðurinn <hallo@bustadurinn.is>',
                to: targetEmail,
                subject,
                html,
            });

            return res.status(200).json({ success: true, message: 'Existing user added and notified.' });

        } else {
            // --- NEW USER FLOW ---

            // Check if invite already exists
            const existingInvite = await db.collection('invitations')
                .where('email', '==', targetEmail)
                .where('house_id', '==', houseId)
                .where('status', '==', 'pending')
                .limit(1)
                .get();

            if (!existingInvite.empty) {
                return res.status(400).json({ error: 'Invite already pending for this user.' });
            }

            // Global daily cap: no invitation is created if its email cannot be sent.
            if (!(await reserveDailyUserEmails(1))) {
                return res.status(429).json({ error: 'Too many requests', message: 'Daily email limit reached. Please try again tomorrow.' });
            }

            // Create Invitation Token
            const token = crypto.randomBytes(32).toString('hex');

            await db.collection('invitations').add({
                email: targetEmail,
                house_id: houseId,
                house_name: houseName,
                invited_by_uid: senderUid,
                invited_by_name: senderName,
                status: 'pending',
                token: token,
                created_at: admin.firestore.FieldValue.serverTimestamp()
            });

            // Sanitize user-controlled data for email
            const sanitizedSenderNameInvite = escapeHtml(senderName || 'Eigandi');
            const sanitizedHouseNameInvite = escapeHtml(houseName);

            const inviteUrl = `${baseUrl}/join?token=${token}`;
            const subject = `Boð frá ${sanitizedSenderNameInvite}`;

            // New HTML Template based on user request
            const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; line-height: 1.6; color: #1a1a1a; }
    .container { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
    .header { background: #1a1a1a; color: #fdfcf8; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
    .header h1 { margin: 0; font-family: 'Fraunces', serif; font-size: 28px; }
    .content { background: white; padding: 40px; border: 1px solid #e8e4df; border-top: none; border-radius: 0 0 8px 8px; }
    .button { display: inline-block; background: #e8b058; color: #1a1a1a; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
    .footer { text-align: center; padding: 20px; color: #8a8580; font-size: 14px; }
    .house-info { background: #fdfcf8; padding: 20px; border-radius: 6px; margin: 20px 0; border: 1px solid #e8e4df; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Boð frá ${sanitizedSenderNameInvite}</h1>
    </div>
    <div class="content">
      <p>Hæ,</p>

      <p><strong>${sanitizedSenderNameInvite}</strong> hefur boðið þér að gerast meðeigandi í sumarhúsinu.</p>

      <div class="house-info">
        <h2 style="margin-top: 0; font-family: 'Fraunces', serif; color: #1a1a1a;">${sanitizedHouseNameInvite}</h2>
        <p style="margin: 0; color: #4a4642;">Smelltu á hlekkinn hér að neðan til að samþykkja boðið.</p>
      </div>

      <p><strong>Sem meðeigandi getur þú:</strong></p>
      <ul>
        <li>Bóka helgar og dvalir</li>
        <li>Skrá útgjöld og sjá fjármál</li>
        <li>Bæta við verkefnum og listum</li>
        <li>Séð allar upplýsingar um húsið</li>
      </ul>

      <a href="${inviteUrl}" class="button">Samþykkja boð</a>

      <p style="margin-top: 40px; font-size: 14px; color: #8a8580;">
        Ef þú fékkst þennan tölvupóst fyrir mistök, getur þú hunsað hann.
      </p>
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} Bústaðurinn.is - Neðri Hóll Hugmyndahús ehf.</p>
    </div>
  </div>
</body>
</html>
            `;

            await resendClient.emails.send({
                from: 'Bústaðurinn <hallo@bustadurinn.is>',
                to: targetEmail,
                subject,
                html,
            });

            return res.status(200).json({ success: true, message: 'Invitation sent to new user.' });
        }

    } catch (error: any) {
        console.error('❌ ERROR in invite-member:', {
            message: error.message,
            stack: error.stack,
            name: error.name,
            code: error.code
        });

        console.log('Environment check:', {
            hasResendKey: !!process.env.RESEND_API_KEY,
            hasFirebaseAccount: !!process.env.FIREBASE_SERVICE_ACCOUNT,
            nodeEnv: process.env.NODE_ENV
        });

        return res.status(500).json({ error: 'Internal server error' });
    }
}
