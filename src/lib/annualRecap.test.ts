import { describe, expect, it } from 'vitest';
import { computeAnnualRecap, toSharedRecap } from './annualRecap';

const day = (date: string) => new Date(date + 'T00:00:00Z');
function booking(start_date: string, end_date: string, user_id: string, user_name: string, type = 'personal') {
    return { start_date, end_date, user_id, user_name, type };
}

describe('computeAnnualRecap', () => {
    it('clips at both year boundaries, excludes checkout, maintenance and cancelled reservations and reports ties', () => {
        const actual = computeAnnualRecap(2025, day('2026-04-01'), [
            booking('2024-12-30', '2025-01-03', 'a', 'Anna'),
            booking('2025-12-30', '2026-01-05', 'b', 'Bjarni'),
            booking('2025-03-03', '2025-03-04', 'c', 'Cecilia'),
            booking('2025-03-04', '2025-03-08', 'c', 'Cecilia', 'rental'),
            booking('2025-04-02', '2025-04-06', 'a', 'Anna', 'maintenance'),
            booking('2025-05-01', '2025-05-01', 'zero', 'Engin'),
            { ...booking('2025-05-02', '2025-05-10', 'a', 'Anna'), status: 'cancelled' },
        ], []);
        expect(actual).toEqual({
            year: 2025, inProgress: false, nights: 9, stays: 4, busiestMonth: { month: 2, nights: 5 },
            most: { nights: 2, names: ['Anna', 'Bjarni'] },
            fewest: { nights: 1, names: ['Cecilia'] }, shopping: null,
        });
    });

    it('counts only nights through yesterday in the current year, including legacy timestamps', () => {
        const actual = computeAnnualRecap(2026, day('2026-03-05'), [
            { user_id: 'a', user_name: 'Anna', type: 'personal', start: day('2026-03-03'), end: { toDate: () => day('2026-03-08') } },
            booking('2026-03-05', '2026-03-07', 'b', 'Bjarni'),
        ], []);
        expect(actual).toMatchObject({ inProgress: true, nights: 2, stays: 1, most: { nights: 2, names: ['Anna'] }, fewest: null });
    });

    it('uses local date fields preferentially, groups changed names by ID, and picks the oldest currently unchecked item', () => {
        const actual = computeAnnualRecap(2025, day('2026-01-10'), [
            { ...booking('2025-01-01', '2025-01-02', 'a', 'Anna'), start: day('2024-12-31'), end: day('2025-01-01') },
            booking('2025-10-10', '2025-10-11', 'a', 'Anna A.'),
        ], [
            { item: 'Lokið', checked: true, created_at: day('2024-01-01') },
            { item: 'Með enga dagsetningu', checked: false },
            { item: 'Kaffi', checked: false, created_at: day('2026-01-08') },
            { item: 'Uppþvottalögur', checked: false, created_at: day('2025-12-31') },
        ]);
        expect(actual.most).toEqual({ nights: 2, names: ['Anna A.'] });
        expect(actual.shopping).toEqual({ label: 'Uppþvottalögur', days: 10 });
        expect(toSharedRecap(actual)).toEqual({ year: 2025, inProgress: false, nights: 2, stays: 2, waitingDays: 10 });
    });
});
