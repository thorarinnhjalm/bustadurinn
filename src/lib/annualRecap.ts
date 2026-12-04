/** Shared by the Vercel API and React. No Firebase or browser dependencies. */
const DAY = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const FIRST_RECAP_YEAR = 2020;

function readDay(value: unknown): number | null {
    if (typeof value !== 'string' || !DATE.test(value)) return null;
    const time = Date.parse(value + 'T00:00:00Z');
    return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
        ? time / DAY : null;
}

function storedDay(value: unknown): number | null {
    if (typeof value === 'object' && value !== null && 'toDate' in value && typeof value.toDate === 'function') {
        value = value.toDate();
    }
    return value instanceof Date && Number.isFinite(value.getTime()) ? Math.floor(value.getTime() / DAY) : null;
}

export type BookingRow = Partial<Record<'start' | 'end' | 'start_date' | 'end_date' | 'type' | 'status' | 'user_id' | 'user_name', unknown>>;
type ShoppingRow = Partial<Record<'item' | 'checked' | 'created_at', unknown>>;

export type RecapRanking = { nights: number; names: string[] };
export type AnnualRecap = {
    year: number;
    inProgress: boolean;
    nights: number;
    stays: number;
    busiestMonth: { month: number; nights: number } | null;
    most: RecapRanking | null;
    fewest: RecapRanking | null;
    shopping: { label: string; days: number } | null;
};
export type SharedRecap = Pick<AnnualRecap, 'year' | 'inProgress' | 'nights' | 'stays'> & { waitingDays: number | null };

export function recapText(value: unknown, maxLength: number): string {
    return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, maxLength) : '';
}

export function recapBookingWindow(year: number, now: Date) {
    const afterYear = Date.UTC(year + 1, 0, 1);
    const today = Math.floor(now.getTime() / DAY) * DAY;
    // Pad the Firestore timestamp bounds for local dates saved from other zones.
    return { low: new Date(Date.UTC(year, 0, 1) - 2 * DAY), high: new Date(Math.min(afterYear, today) + 2 * DAY) };
}

export function clipRecapBooking(booking: BookingRow, year: number, now: Date) {
    if (!['personal', 'guest', 'rental'].some(type => booking.type === type)) return null;
    if (['cancelled', 'canceled', 'rejected', 'declined', 'pending'].some(status => booking.status === status)) return null;
    const arrival = readDay(booking.start_date) ?? storedDay(booking.start);
    const checkout = readDay(booking.end_date) ?? storedDay(booking.end);
    if (arrival === null || checkout === null) return null;
    const start = Math.max(arrival, Date.UTC(year, 0, 1) / DAY);
    const end = Math.min(checkout, Date.UTC(year + 1, 0, 1) / DAY, Math.floor(now.getTime() / DAY));
    return end > start ? { start: new Date(start * DAY), end: new Date(end * DAY), nights: end - start, arrival } : null;
}

/** One interpretation of a booking for both Árbók and the interactive recap. */
export function summarizeRecapBookings<T extends BookingRow>(year: number, now: Date, bookings: T[]) {
    const people = new Map<string, { userId: string; userName: string; nights: number; bookings: number; latest: number }>();
    const monthCounts = new Array<number>(12).fill(0);
    const ranges: Array<{ booking: T; start: Date; end: Date }> = [];
    let nights = 0;
    for (const booking of bookings) {
        const range = clipRecapBooking(booking, year, now);
        if (!range) continue;
        ranges.push({ booking, start: range.start, end: range.end });
        nights += range.nights;
        for (let ms = +range.start; ms < +range.end; ms += DAY) monthCounts[new Date(ms).getUTCMonth()]++;
        // Guest/rental stays count in the total, not as personal stays of their registrant.
        if (booking.type !== 'personal' || typeof booking.user_id !== 'string' || !booking.user_id) continue;
        const previous = people.get(booking.user_id);
        const name = recapText(booking.user_name, 80);
        people.set(booking.user_id, {
            userId: booking.user_id,
            userName: (range.arrival >= (previous?.latest ?? -Infinity) ? name || previous?.userName : previous?.userName || name) || 'Ónafngreindur bókari',
            nights: (previous?.nights ?? 0) + range.nights,
            bookings: (previous?.bookings ?? 0) + 1,
            latest: Math.max(range.arrival, previous?.latest ?? -Infinity),
        });
    }
    const ranked = [...people.values()].sort((a, b) => b.nights - a.nights || a.userName.localeCompare(b.userName, 'is'));
    const rank = (n: number | undefined): RecapRanking | null => n === undefined ? null :
        { nights: n, names: ranked.filter(person => person.nights === n).map(person => person.userName) };
    const peak = Math.max(...monthCounts);
    return {
        ranges, nights, stays: ranges.length,
        busiestMonth: peak ? { month: monthCounts.indexOf(peak), nights: peak } : null,
        families: ranked.map(({ userId, userName, nights, bookings }) => ({ userId, userName, nights, bookings })),
        most: rank(ranked[0]?.nights),
        fewest: ranked.length > 1 ? rank(ranked.at(-1)?.nights) : null,
    };
}

export function computeAnnualRecap(year: number, now: Date, bookings: BookingRow[], shopping: ShoppingRow[]): AnnualRecap {
    const today = Math.floor(now.getTime() / DAY);
    const { nights, stays, busiestMonth, most, fewest } = summarizeRecapBookings(year, now, bookings);
    let oldest: { label: string; day: number } | null = null;
    for (const entry of shopping) {
        const day = storedDay(entry.created_at), label = recapText(entry.item, 100);
        if (entry.checked || day === null || day > today || !label) continue;
        if (!oldest || day < oldest.day || (day === oldest.day && label.localeCompare(oldest.label, 'is') < 0)) {
            oldest = { label, day };
        }
    }
    return {
        year, inProgress: now.getTime() < Date.UTC(year + 1, 0, 1), nights, stays, busiestMonth, most, fewest,
        shopping: oldest && { label: oldest.label, days: today - oldest.day },
    };
}

/** Deliberate allowlist. Never spread house, booking or share document data onto the wire. */
export function toSharedRecap(recap: AnnualRecap): SharedRecap {
    return {
        year: recap.year, inProgress: recap.inProgress, nights: recap.nights, stays: recap.stays,
        waitingDays: recap.shopping?.days ?? null,
    };
}
