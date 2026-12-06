/**
 * Rate Limiting Utilities
 * Prevents API abuse and DoS attacks using Upstash Redis
 */

import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

// Initialize Redis client (only if env vars are set)
let redis: Redis | null = null;

function getRedis(): Redis {
    if (!redis) {
        const url = process.env.UPSTASH_REDIS_REST_URL;
        const token = process.env.UPSTASH_REDIS_REST_TOKEN;

        if (!url || !token) {
            console.warn('⚠️ UPSTASH_REDIS credentials not set. Rate limiting disabled.');
            throw new Error('Rate limiting not configured');
        }

        redis = new Redis({ url, token });
    }
    return redis;
}

/**
 * Rate limiter for contact form submissions
 * Limit: 5 requests per hour per IP
 */
let _contactRateLimit: Ratelimit | null = null;
export function getContactRateLimit(): Ratelimit {
    if (!_contactRateLimit) {
        _contactRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(5, '1 h'),
            analytics: true,
            prefix: 'ratelimit:contact',
        });
    }
    return _contactRateLimit;
}

/**
 * Rate limiter for email sending
 * Limit: 10 requests per hour per user
 */
let _emailRateLimit: Ratelimit | null = null;
export function getEmailRateLimit(): Ratelimit {
    if (!_emailRateLimit) {
        _emailRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(10, '1 h'),
            analytics: true,
            prefix: 'ratelimit:email',
        });
    }
    return _emailRateLimit;
}

/**
 * Rate limiter for invoice creation
 * Limit: 5 requests per hour per user
 */
let _invoiceRateLimit: Ratelimit | null = null;
export function getInvoiceRateLimit(): Ratelimit {
    if (!_invoiceRateLimit) {
        _invoiceRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(5, '1 h'),
            analytics: true,
            prefix: 'ratelimit:invoice',
        });
    }
    return _invoiceRateLimit;
}

/**
 * Rate limiter for booking notification fan-out
 * Limit: 30 requests per hour per user
 */
let _bookingNotificationRateLimit: Ratelimit | null = null;
export function getBookingNotificationRateLimit(): Ratelimit {
    if (!_bookingNotificationRateLimit) {
        _bookingNotificationRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(30, '1 h'),
            analytics: true,
            prefix: 'ratelimit:booking-notification',
        });
    }
    return _bookingNotificationRateLimit;
}

/**
 * Rate limiter for push notifications
 * Limit: 30 requests per hour per user
 */
let _pushRateLimit: Ratelimit | null = null;
export function getPushRateLimit(): Ratelimit {
    if (!_pushRateLimit) {
        _pushRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(30, '1 h'),
            analytics: true,
            prefix: 'ratelimit:push',
        });
    }
    return _pushRateLimit;
}

/**
 * Resolve a limiter without throwing when Upstash is not configured.
 * Returns null if the limiter cannot be created (use with failOpen routes).
 */
export function tryGetRateLimit(getter: () => Ratelimit): Ratelimit | null {
    try {
        return getter();
    } catch (error) {
        console.warn('Rate limiter unavailable:', error instanceof Error ? error.message : error);
        return null;
    }
}

/**
 * Helper to check rate limit and return appropriate response.
 * By default fails CLOSED (503) if the limiter backend errors. Pass
 * `{ failOpen: true }` for already-authenticated routes where a Redis outage
 * should not take the feature down: the failure is logged and the request allowed.
 */
export async function checkRateLimit(
    ratelimit: Ratelimit,
    identifier: string,
    options: { failOpen?: boolean } = {}
): Promise<{ allowed: boolean; error?: any }> {
    try {
        const { success } = await ratelimit.limit(identifier);

        if (!success) {
            return {
                allowed: false,
                error: {
                    status: 429,
                    body: {
                        error: 'Too many requests',
                        message: 'Rate limit exceeded. Please try again later.',
                        remaining: 0
                    }
                }
            };
        }

        return { allowed: true };
    } catch (error) {
        if (options.failOpen) {
            console.warn('Rate limit check failed, allowing request (fail-open):', error);
            return { allowed: true };
        }
        // If rate limiting fails (e.g., Redis down), fail closed for security
        console.error('Rate limit check failed:', error);
        return {
            allowed: false,
            error: {
                status: 503,
                body: {
                    error: 'Service temporarily unavailable',
                    message: 'Rate limiting service temporarily unavailable. Please try again shortly.'
                }
            }
        };
    }
}

/**
 * Get identifier from request (IP address)
 */
export function getIdentifier(req: any): string {
    return (
        req.headers['x-forwarded-for'] ||
        req.headers['x-real-ip'] ||
        req.socket?.remoteAddress ||
        'unknown'
    );
}

/**
 * Rate limiter for unauthenticated invitation lookups (api/invite-info.ts)
 * Limit: 30 requests per hour per IP
 */
let _inviteLookupRateLimit: Ratelimit | null = null;
export function getInviteLookupRateLimit(): Ratelimit {
    if (!_inviteLookupRateLimit) {
        _inviteLookupRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(30, '1 h'),
            analytics: true,
            prefix: 'ratelimit:invite-lookup',
        });
    }
    return _inviteLookupRateLimit;
}

/**
 * Rate limiter for joining a house (api/join-house.ts)
 * Limit: 20 requests per hour per user
 */
let _joinHouseRateLimit: Ratelimit | null = null;
export function getJoinHouseRateLimit(): Ratelimit {
    if (!_joinHouseRateLimit) {
        _joinHouseRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(20, '1 h'),
            analytics: true,
            prefix: 'ratelimit:join-house',
        });
    }
    return _joinHouseRateLimit;
}

/**
 * Rate limiter for unauthenticated guest-link guestbook entries (api/guestbook-entry.ts)
 * Limit: 10 requests per hour per IP
 */
let _guestbookRateLimit: Ratelimit | null = null;
export function getGuestbookRateLimit(): Ratelimit {
    if (!_guestbookRateLimit) {
        _guestbookRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(10, '1 h'),
            analytics: true,
            prefix: 'ratelimit:guestbook-entry',
        });
    }
    return _guestbookRateLimit;
}

/**
 * Rate limiter for house member lookups (api/house-members.ts)
 * Limit: 120 requests per hour per user
 */
let _houseMembersRateLimit: Ratelimit | null = null;
export function getHouseMembersRateLimit(): Ratelimit {
    if (!_houseMembersRateLimit) {
        _houseMembersRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(120, '1 h'),
            analytics: true,
            prefix: 'ratelimit:house-members',
        });
    }
    return _houseMembersRateLimit;
}

/**
 * Rate limiter for in-app/push house notifications (api/house-notification.ts)
 * Limit: 60 requests per hour per user
 */
let _houseNotificationRateLimit: Ratelimit | null = null;
export function getHouseNotificationRateLimit(): Ratelimit {
    if (!_houseNotificationRateLimit) {
        _houseNotificationRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(60, '1 h'),
            analytics: true,
            prefix: 'ratelimit:house-notification',
        });
    }
    return _houseNotificationRateLimit;
}

/**
 * Rate limiter for membership changes and account deletion
 * (api/leave-house.ts, api/remove-member.ts, api/transfer-manager.ts,
 * api/delete-account.ts). One shared bucket per user.
 * Limit: 10 requests per hour per user
 */
let _membershipChangeRateLimit: Ratelimit | null = null;
export function getMembershipChangeRateLimit(): Ratelimit {
    if (!_membershipChangeRateLimit) {
        _membershipChangeRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(10, '1 h'),
            analytics: true,
            prefix: 'ratelimit:membership-change',
        });
    }
    return _membershipChangeRateLimit;
}

/**
 * Rate limiter for api/send-email.ts callers whose token email is NOT verified
 * (restricted to the onboarding templates, mailed to themselves only).
 * Limit: 3 requests per day per user
 */
let _unverifiedEmailRateLimit: Ratelimit | null = null;
export function getUnverifiedEmailRateLimit(): Ratelimit {
    if (!_unverifiedEmailRateLimit) {
        _unverifiedEmailRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(3, '1 d'),
            analytics: true,
            prefix: 'ratelimit:email-unverified',
        });
    }
    return _unverifiedEmailRateLimit;
}

/**
 * Rate limiter for CSP violation reports (api/csp-report.ts), unauthenticated.
 * Limit: 60 requests per hour per IP
 */
let _cspReportRateLimit: Ratelimit | null = null;
export function getCspReportRateLimit(): Ratelimit {
    if (!_cspReportRateLimit) {
        _cspReportRateLimit = new Ratelimit({
            redis: getRedis(),
            limiter: Ratelimit.slidingWindow(60, '1 h'),
            analytics: true,
            prefix: 'ratelimit:csp-report',
        });
    }
    return _cspReportRateLimit;
}

/** Bounded annual recap reads and anonymous link lookups. */
let annualRecapRateLimit: Ratelimit | null = null;
export function getAnnualRecapRateLimit(): Ratelimit {
    return (annualRecapRateLimit ??= new Ratelimit({
        redis: getRedis(),
        limiter: Ratelimit.slidingWindow(60, '1 h'),
        prefix: 'ratelimit:annual-recap',
    }));
}

/**
 * Rate limiters for house invitations (api/invite-member.ts)
 * Limit: 20 per hour and 50 per day per user, so one account cannot use up
 * the site-wide daily email cap on its own.
 */
let _inviteDailyRateLimit: Ratelimit | null = null;
export function getInviteDailyRateLimit(): Ratelimit {
    return (_inviteDailyRateLimit ??= new Ratelimit({
        redis: getRedis(),
        limiter: Ratelimit.slidingWindow(50, '1 d'),
        analytics: true,
        prefix: 'ratelimit:invite-member-daily',
    }));
}

let _inviteRateLimit: Ratelimit | null = null;
export function getInviteRateLimit(): Ratelimit {
    return (_inviteRateLimit ??= new Ratelimit({
        redis: getRedis(),
        limiter: Ratelimit.slidingWindow(20, '1 h'),
        analytics: true,
        prefix: 'ratelimit:invite-member',
    }));
}

/**
 * Global daily cap on emails that ordinary users can cause to be sent
 * to other people (invite-member, send-email for non-admins,
 * booking-notification). Admin and cron mail is not counted, nor the contact
 * form (it only mails the site owner and has its own per-IP limit). One shared counter for the whole site,
 * so many accounts together cannot exceed it either.
 */
export const DAILY_USER_EMAIL_CAP = 500;
let _dailyUserEmailCap: Ratelimit | null = null;
function getDailyUserEmailCap(): Ratelimit {
    return (_dailyUserEmailCap ??= new Ratelimit({
        redis: getRedis(),
        limiter: Ratelimit.fixedWindow(DAILY_USER_EMAIL_CAP, '1 d'),
        prefix: 'cap:user-emails',
    }));
}

/**
 * Reserve `count` emails from today's global cap. Returns false (and logs an
 * error) when the cap is reached. If the limiter backend is unavailable the
 * email is allowed and a warning logged, like the other authenticated limits.
 */
export async function reserveDailyUserEmails(count = 1): Promise<boolean> {
    const limiter = tryGetRateLimit(getDailyUserEmailCap);
    if (!limiter) return true;
    try {
        const { success } = await limiter.limit('global', { rate: count });
        if (!success) {
            console.error(`Daily user email cap reached (${DAILY_USER_EMAIL_CAP}/day); email not sent`);
        }
        return success;
    } catch (error) {
        console.warn('Daily email cap check failed, allowing email (fail-open):', error);
        return true;
    }
}
