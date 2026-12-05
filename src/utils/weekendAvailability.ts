import { addDays, startOfDay } from 'date-fns';
import { rangesOverlap } from '@/services/bookingService';

export type WeekendBooking = { start: Date; end: Date; type: string };
export type NightStatus = 'free' | 'booked' | 'maintenance';

/** Friday counts as the upcoming weekend until local midnight. */
export function upcomingFriday(date: Date): Date {
    return addDays(startOfDay(date), (5 - date.getDay() + 7) % 7);
}

/** Snap any selected day to its weekend (Saturday/Sunday use the preceding Friday). */
export function fridayOfWeek(date: Date): Date {
    return addDays(startOfDay(date), 4 - ((date.getDay() + 6) % 7));
}

export function weekendNights(friday: Date, bookings: WeekendBooking[]) {
    const nights = [friday, addDays(friday, 1)].map(date => {
        const overlapping = bookings.filter(b => rangesOverlap(date, addDays(date, 1), b.start, b.end));
        const status: NightStatus = overlapping.some(b => b.type === 'maintenance')
            ? 'maintenance' : overlapping.length ? 'booked' : 'free';
        return { date, status };
    });
    const freeCount = nights.filter(n => n.status === 'free').length;
    return { nights, freeCount };
}
