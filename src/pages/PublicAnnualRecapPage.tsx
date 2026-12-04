import { useEffect, useState } from 'react';
import RecapStory from '@/components/wrapped/RecapStory';
import { requestRecap, RecapRequestError } from '@/components/wrapped/recapClient';
import type { SharedRecap } from '@/lib/annualRecap';

export default function PublicAnnualRecapPage() {
    const [recap, setRecap] = useState<SharedRecap | null>(null);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        document.title = 'Árið í bústaðnum | Bústaðurinn.is';
        const token = window.location.hash.slice(1);
        const controller = new AbortController();
        // Use the URL fragment and a POST body so the capability is absent
        // from server URLs, referrers and URL-based analytics.
        void requestRecap<{ recap: SharedRecap }>({ action: 'open', token }, controller.signal)
            .then(result => { if (!controller.signal.aborted) setRecap(result.recap); })
            .catch((reason: unknown) => {
                if (controller.signal.aborted) return;
                setError(reason instanceof RecapRequestError && reason.status === 404 ? 'missing' : 'retry');
            });
        return () => controller.abort();
    }, [attempt]);
    return <main className="recap-page"><div className="recap-shell">
        <h1>Árið í bústaðnum</h1>
        {recap ? <RecapStory recap={recap} /> : error ? <div role="alert">
            <p>{error === 'missing' ? 'Þessi deilihlekkur er ekki virkur.' : 'Ekki tókst að sækja ársuppgjörið.'}</p>
            {error === 'retry' && <button type="button" className="recap-action" onClick={() => { setError(''); setAttempt(i => i + 1); }}>Reyna aftur</button>}
        </div> : <p role="status">Sæki ársuppgjörið…</p>}
    </div></main>;
}
