import { describe, expect, it } from 'vitest';
import { fridayOfWeek, upcomingFriday, weekendNights } from './weekendAvailability';

const d = (day: number) => new Date(2026, 11, day);
const statuses = (rows: Parameters<typeof weekendNights>[1]) => weekendNights(d(11), rows).nights.map(n => n.status);

describe('weekend availability', () => {
    it('picks this Friday on Friday and the following Friday from Saturday', () => {
        expect(upcomingFriday(d(8))).toEqual(d(11));
        expect(upcomingFriday(new Date(2026, 11, 11, 21))).toEqual(d(11));
        expect(upcomingFriday(d(12))).toEqual(d(18));
        expect(fridayOfWeek(d(13))).toEqual(d(11));
    });

    it('leaves checkout day free, including stays either side of the weekend', () => {
        expect(statuses([{ start: d(9), end: d(11), type: 'personal' }, { start: d(13), end: d(15), type: 'guest' }]))
            .toEqual(['free', 'free']);
        expect(statuses([{ start: d(10), end: d(12), type: 'rental' }])).toEqual(['booked', 'free']);
    });

    it('counts legacy same-day bookings and marks maintenance distinctly', () => {
        expect(statuses([{ start: d(11), end: d(11), type: 'personal' }, { start: d(12), end: d(14), type: 'maintenance' }]))
            .toEqual(['booked', 'maintenance']);
        expect(statuses([{ start: d(10), end: d(14), type: 'personal' }])).toEqual(['booked', 'booked']);
    });
});
