import { Resend } from 'resend';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { admin, getDb, initializeFirebaseAdmin } from './utils/firebaseAdmin.js';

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

const resend = new Resend(process.env.RESEND_API_KEY);

// Saved with the Admin SDK: firestore.rules allow no client writes to
// contact_submissions, so the rate limit above cannot be bypassed.
async function saveToFirestore(data: { name: string; email: string; message: string }) {
    try {
        initializeFirebaseAdmin();
        const db = getDb();
        if (!db) throw new Error('Firebase Admin not configured');
        await db.collection('contact_submissions').add({
            name: data.name,
            email: data.email,
            message: data.message,
            created_at: admin.firestore.FieldValue.serverTimestamp(),
            status: 'new',
        });
        return true;
    } catch (error) {
        console.error('Failed to save contact submission:', error);
        return false;
    }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
    // Only allow POST
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        // 🔒 RATE LIMITING: Prevent spam/abuse (5 requests per hour)
        const { checkRateLimit, getContactRateLimit, getIdentifier, reserveDailyUserEmails } = await import('./utils/ratelimit.js');
        const identifier = getIdentifier(req);
        const rateLimitResult = await checkRateLimit(getContactRateLimit(), identifier);

        if (!rateLimitResult.allowed) {
            return res.status(rateLimitResult.error.status).json(rateLimitResult.error.body);
        }

        const { name, email, message } = req.body;

        // Validation
        if (!name || !email || !message) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        // Input validation
        if (
            typeof name !== 'string' || typeof email !== 'string' || typeof message !== 'string' ||
            name.length > 200 ||
            email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            message.length > 5000
        ) {
            return res.status(400).json({ error: 'Invalid input' });
        }

        // Save to Firestore (awaited so the write is not cut off when the function ends)
        const saved = await saveToFirestore({ name, email, message });

        // Global daily cap on user-triggered mail: the message is still saved.
        if (!(await reserveDailyUserEmails(1))) {
            return res.status(saved ? 200 : 429).json(saved ? { success: true } : { error: 'Too many requests' });
        }

        // 🔒 SECURITY: Sanitize message to prevent XSS in admin emails
        const sanitizedName = escapeHtml(name);
        const sanitizedMessage = escapeHtml(message);

        // Send email via Resend
        const data = await resend.emails.send({
            from: 'Bústaðurinn <hallo@bustadurinn.is>',
            to: ['thorarinnhjalmarsson@gmail.com'], // Your email
            subject: `Ný skilaboð frá ${sanitizedName}`,
            html: `
                <h2>Ný skilaboð frá bústaðurinn.is</h2>
                <p><strong>Nafn:</strong> ${sanitizedName}</p>
                <p><strong>Netfang:</strong> ${escapeHtml(email)}</p>
                <p><strong>Skilaboð:</strong></p>
                <p>${sanitizedMessage.replace(/\n/g, '<br>')}</p>
            `,
        });

        return res.status(200).json({ success: true, data });
    } catch (error: any) {
        console.error('Error sending contact email:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
