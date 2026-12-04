import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { useAppStore } from '@/store/appStore';
import { useImpersonation } from '@/contexts/ImpersonationContext';
import PageTitle from '@/components/PageTitle';
import { FIRST_RECAP_YEAR, toSharedRecap, type AnnualRecap } from '@/lib/annualRecap';
import RecapStory from '@/components/wrapped/RecapStory';
import { requestRecap } from '@/components/wrapped/recapClient';
import type { House } from '@/types/models';

type HouseRecap = { recap: AnnualRecap; token: string | null; manager: boolean };

function RecapForHouseYear({ house, year }: { house: House; year: number }) {
    const houseId = house.id;
    const [data, setData] = useState<HouseRecap | null>(null);
    const [error, setError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [preview, setPreview] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    useEffect(() => {
        const controller = new AbortController();
        void (async () => {
            try {
                const idToken = await auth.currentUser?.getIdToken();
                if (!idToken) throw new Error('No auth');
                const response = await requestRecap<HouseRecap>({ action: 'read', houseId, year }, controller.signal, idToken);
                if (!controller.signal.aborted) setData(response);
            } catch {
                if (!controller.signal.aborted) setError(true);
            }
        })();
        return () => controller.abort();
    }, [houseId, year, attempt]);

    async function changeLink(action: 'publish' | 'revoke') {
        setBusy(true); setMessage('');
        try {
            const idToken = await auth.currentUser?.getIdToken();
            if (!idToken) throw new Error('No auth');
            const { token } = await requestRecap<{ token: string | null }>({ action, houseId, year }, undefined, idToken);
            setData(previous => previous && { ...previous, token });
            setPreview(false);
            setMessage(action === 'publish' ? 'Deilihlekkurinn er tilbúinn.' : 'Deilihlekkurinn var gerður óvirkur.');
        } catch {
            setMessage('Ekki tókst að ' + (action === 'publish' ? 'búa til hlekkinn.' : 'gera hlekkinn óvirkan.'));
        } finally {
            setBusy(false);
        }
    }

    if (error) return <div role="alert">
        <p>Ekki tókst að hlaða ársuppgjörinu.</p>
        <button type="button" className="recap-action" onClick={() => { setError(false); setAttempt(i => i + 1); }}>Reyna aftur</button>
    </div>;
    if (!data) return <p role="status">Sæki ársuppgjörið…</p>;
    const shared = toSharedRecap(data.recap);
    const href = data.token ? new URL('/arid/deila#' + data.token, window.location.origin).href : '';
    return <>
        <RecapStory key={preview ? 'preview' : 'private'} recap={shared} detail={preview ? undefined : data.recap}
            name={preview ? undefined : house.name} image={preview ? undefined : house.image_url ?? house.gallery_urls?.[0]} />
        <p className="mt-3 text-sm">{preview ? 'Svona lítur deiliútgáfan út.' :
            'Bókaðar nætur, ekki staðfest mæting. Innkaupalistinn miðast við stöðuna í dag.'}</p>
        <div className="recap-sharing">
            <h2>Deila ársuppgjörinu</h2>
            <p>Deiliútgáfan sýnir bara heildartölur og biðtíma. Engin nöfn, húsmynd, heimilisfang, vörulýsing eða dagatal.</p>
            {!data.manager && <p>Bústaðastjóri getur búið til hlekk sem opnast án innskráningar.</p>}
            {data.manager && !href && <div className="recap-share-buttons">
                <button type="button" className="recap-action" disabled={busy} onClick={() => setPreview(!preview)}>
                    {preview ? 'Til baka í mitt yfirlit' : 'Forskoða deiliútgáfu'}
                </button>
                {preview && <button type="button" className="recap-action" disabled={busy} onClick={() => void changeLink('publish')}>Búa til deilihlekk</button>}
            </div>}
            {data.manager && href && <>
                <label htmlFor="recap-share-url">Virki deilihlekkurinn</label>
                <input id="recap-share-url" readOnly value={href} onFocus={event => event.currentTarget.select()} />
                <p>Allir með hlekkinn geta séð vistuðu útgáfuna þar til þú gerir hann óvirkan.</p>
                <div className="recap-share-buttons">
                    <a className="recap-action" href={href} target="_blank" rel="noopener noreferrer">Opna deiliútgáfu</a>
                    <button type="button" className="recap-action" onClick={() => {
                        void navigator.clipboard?.writeText(href).then(
                            () => setMessage('Hlekkur afritaður.'),
                            () => setMessage('Veldu hlekkinn í reitnum til að afrita hann.'),
                        );
                        if (!navigator.clipboard) setMessage('Veldu hlekkinn í reitnum til að afrita hann.');
                    }}>Afrita hlekk</button>
                    <button type="button" disabled={busy} className="recap-action" onClick={() => void changeLink('revoke')}>Gera hlekk óvirkan</button>
                </div>
            </>}
            {message && <p role="status">{message}</p>}
        </div>
    </>;
}

export default function AnnualRecapPage() {
    const house = useAppStore(state => state.currentHouse);
    const user = useAppStore(state => state.currentUser);
    const { isImpersonating } = useImpersonation();
    const latest = new Date().getUTCFullYear();
    const [params] = useSearchParams();
    const [year, setYear] = useState(() => {
        const requested = Number(params.get('ar'));
        return Number.isInteger(requested) && requested >= FIRST_RECAP_YEAR && requested <= latest ? requested : latest;
    });
    return <main className="recap-page"><div className="recap-shell">
        <PageTitle title="Árið í bústaðnum" />
        <div className="recap-top">
            <Link to={`/arbok?ar=${year}`} reloadDocument>← Árbók bústaðarins</Link>
            <div className="flex items-center gap-2"><label htmlFor="recap-year">Ár</label><select id="recap-year" value={year} onChange={event => setYear(Number(event.target.value))}>
                {Array.from({ length: Math.max(1, latest - FIRST_RECAP_YEAR + 1) }, (_, i) => <option key={latest - i}>{latest - i}</option>)}
            </select></div>
        </div>
        <h1><Sparkles size={25} aria-hidden="true" className="inline mr-2" />Árið í bústaðnum</h1>
        {house && user && !isImpersonating ? <RecapForHouseYear key={user.uid + '/' + house.id + '/' + year} house={house} year={year} />
            : <p>Veldu þinn bústað á stjórnborðinu til að sjá ársuppgjörið.</p>}
    </div></main>;
}
