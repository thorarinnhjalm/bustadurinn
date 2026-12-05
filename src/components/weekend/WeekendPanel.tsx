import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { is } from 'date-fns/locale';
import { useId } from 'react';
import { useWeekendAvailability } from '@/hooks/useWeekendAvailability';
import { fromDateInputValue, toDateInputValue } from '@/utils/localDate';
import { fridayOfWeek } from '@/utils/weekendAvailability';
import '@/styles/cabin-refresh.css';

interface Props {
    houseId?: string;
    friday: Date;
    onSelect?: (date: Date) => void;
    onBook?: (start: Date, end: Date) => void;
    earliest?: Date;
}

export default function WeekendPanel({ houseId, friday, onSelect, onBook, earliest }: Props) {
    const titleId = useId();
    const availability = useWeekendAvailability(houseId, friday);
    const sunday = addDays(friday, 2);
    const dateLabel = `${format(friday, 'd. MMMM', { locale: is })} til ${format(sunday, 'd. MMMM', { locale: is })}`;
    const nights = availability.state === 'ready' ? availability.nights : [];
    const freeNights = nights.filter(n => n.status === 'free');
    const heading = availability.state === 'loading' ? 'Athuga stöðuna…'
        : availability.state !== 'ready' ? 'Staða óstaðfest'
            : availability.freeCount === 2 ? 'Laust um helgina'
                : availability.freeCount === 1 ? 'Ein laus nótt'
                    : nights.some(n => n.status === 'maintenance') ? 'Engin nótt laus' : 'Bókað um helgina';
    const bookingStart = freeNights[0]?.date;
    const canBook = !!bookingStart && !!onBook && (!earliest || friday >= earliest);

    return (
        <section className="cabin-weekend" aria-labelledby={titleId}>
            <div className="cabin-weekend__top">
                <h2 className="cabin-eyebrow" id={titleId}>
                    <CalendarDays size={17} aria-hidden="true" /> {onSelect ? 'Helgarstaða' : 'Næsta helgi'}
                </h2>
                {onSelect && (
                    <div className="cabin-weekend__controls" aria-label="Velja helgi" role="group">
                        <button type="button" aria-label="Fyrri helgi"
                            disabled={!!earliest && friday <= earliest}
                            onClick={() => onSelect(addDays(friday, -7))}><ChevronLeft size={17} aria-hidden="true" /></button>
                        <input type="date" aria-label="Veldu dag í helgi"
                            min={earliest ? toDateInputValue(earliest) : undefined}
                            value={toDateInputValue(friday)}
                            onChange={e => {
                                const date = fromDateInputValue(e.target.value);
                                if (date && (!earliest || fridayOfWeek(date) >= earliest)) onSelect(fridayOfWeek(date));
                            }} />
                        <button type="button" aria-label="Næsta helgi"
                            onClick={() => onSelect(addDays(friday, 7))}><ChevronRight size={17} aria-hidden="true" /></button>
                    </div>
                )}
            </div>
            <div className="cabin-weekend__body">
                <div aria-live="polite">
                    <p className="cabin-weekend__status">{heading}</p>
                    <p className="cabin-weekend__date">{dateLabel}</p>
                    {availability.state === 'unavailable' && <p className="cabin-weekend__date">Ekki tókst að staðfesta lausar nætur.</p>}
                </div>
                {nights.length > 0 && (
                    <ul className="cabin-weekend__nights" aria-label="Staða gistinátta">
                        {nights.map(n => (
                            <li key={toDateInputValue(n.date)} data-status={n.status}>
                                <span>{format(n.date, 'EEEE', { locale: is })}</span>
                                <strong>{n.status === 'free' ? 'Laust' : n.status === 'maintenance' ? 'Viðhald' : 'Bókað'}</strong>
                            </li>
                        ))}
                    </ul>
                )}
                {!onSelect && (
                    <Link className="cabin-link" to={`/calendar?helgi=${toDateInputValue(friday)}`}>
                        Skoða í dagatali <ArrowRight size={17} aria-hidden="true" />
                    </Link>
                )}
                {canBook && (
                    <button type="button" className="cabin-button" onClick={() => onBook(bookingStart, addDays(bookingStart, freeNights.length))}>
                        {freeNights.length === 2 ? 'Bóka helgina' : 'Bóka lausu nóttina'} <ArrowRight size={17} aria-hidden="true" />
                    </button>
                )}
            </div>
        </section>
    );
}
