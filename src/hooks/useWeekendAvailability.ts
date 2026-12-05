import { useEffect, useState } from 'react';
import { addDays } from 'date-fns';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { fromDateInputValue, toDateInputValue } from '@/utils/localDate';
import { weekendNights } from '@/utils/weekendAvailability';
import { logger } from '@/utils/logger';

type Result = ReturnType<typeof weekendNights>;
export type WeekendAvailability = { state: 'loading' | 'unavailable' } | ({ state: 'ready' } & Result);

export function useWeekendAvailability(houseId: string | undefined, friday: Date): WeekendAvailability {
    const day = toDateInputValue(friday);
    const key = houseId ? `${houseId}/${day}` : '';
    const [sample, setSample] = useState<{ key: string; availability: WeekendAvailability }>();
    useEffect(() => {
        const start = fromDateInputValue(day);
        if (!houseId || !start) return;
        // Same existing (start, end) collection index as Árbók. Include legacy
        // one-day records ending at their start, then use the booking overlap rule.
        const bookings = query(
            collection(db, 'houses', houseId, 'bookings'),
            where('start', '<', addDays(start, 2)),
            where('end', '>=', start),
            orderBy('start'),
        );
        return onSnapshot(bookings, { includeMetadataChanges: true }, snapshot => {
            if (snapshot.metadata.fromCache) {
                setSample({ key, availability: { state: 'unavailable' } });
                return;
            }
            const rows = snapshot.docs.map(doc => {
                const data = doc.data();
                return { start: data.start?.toDate?.(), end: data.end?.toDate?.(), type: data.type };
            });
            if (rows.some(b => !(b.start instanceof Date) || !(b.end instanceof Date) || b.end < b.start)) {
                setSample({ key, availability: { state: 'unavailable' } });
                return;
            }
            setSample({ key, availability: { state: 'ready', ...weekendNights(start, rows) } });
        }, error => {
            logger.error('Weekend availability:', error);
            setSample({ key, availability: { state: 'unavailable' } });
        });
    }, [day, houseId, key]);

    if (!houseId) return { state: 'unavailable' };
    return sample?.key === key ? sample.availability : { state: 'loading' };
}
