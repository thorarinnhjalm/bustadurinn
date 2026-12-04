import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Download, Volume2, VolumeX } from 'lucide-react';
import type { AnnualRecap, SharedRecap } from '@/lib/annualRecap';
import './recap.css';

const nf = new Intl.NumberFormat('is-IS');
const monthName = new Intl.DateTimeFormat('is-IS', { month: 'long', timeZone: 'UTC' });
const singular = (n: number) => n % 10 === 1 && n % 100 !== 11;
const nightsLabel = (n: number) => singular(n) ? 'bókuð gistinótt' : 'bókaðar gistinætur';
const daysLabel = (n: number) => singular(n) ? 'dagur' : 'dagar';

async function downloadRecap(data: SharedRecap) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
    gradient.addColorStop(0, '#10282d'); gradient.addColorStop(1, '#15594f');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1080, 1350);
    ctx.strokeStyle = '#b6df9e'; ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
        ctx.beginPath(); ctx.ellipse(920, 200, 180 + i * 26, 280 + i * 24, 0.6, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#fff7df'; ctx.font = 'bold 44px sans-serif';
    ctx.fillText(data.inProgress ? 'ÁRIÐ TIL ÞESSA' : 'ÁRIÐ Í BÚSTAÐNUM', 78, 136);
    ctx.fillStyle = '#c8f0a5'; ctx.font = 'bold 150px Georgia'; ctx.fillText(String(data.year), 76, 345);
    ctx.fillStyle = '#fff7df'; ctx.font = 'bold 140px Georgia'; ctx.fillText(nf.format(data.nights), 76, 603, 920);
    ctx.font = 'bold 46px sans-serif'; ctx.fillText(nightsLabel(data.nights), 84, 676);
    ctx.fillText(nf.format(data.stays) + (singular(data.stays) ? ' bókun alls' : ' bókanir alls'), 84, 827);
    if (data.waitingDays !== null) {
        ctx.font = '40px sans-serif'; ctx.fillText('Lengsta bið á innkaupalistanum', 84, 984, 912);
        ctx.fillText(nf.format(data.waitingDays) + ' ' + daysLabel(data.waitingDays), 84, 1050);
    }
    ctx.font = 'bold 39px sans-serif'; ctx.fillText('Bústaðurinn.is', 84, 1246);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('PNG unavailable')), 'image/png'));
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'arid-i-bustadnum-' + data.year + '.png';
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const chords = [[130.81, 164.81, 196], [110, 130.81, 164.81], [87.31, 130.81, 174.61], [98, 146.83, 196]];
function playChord(context: AudioContext, output: GainNode, index: number) {
    const now = context.currentTime;
    for (const [n, frequency] of chords[index % chords.length].entries()) {
        const oscillator = context.createOscillator(), volume = context.createGain();
        const start = now + n * .12;
        oscillator.type = 'sine'; oscillator.frequency.value = frequency;
        volume.gain.setValueAtTime(.0001, start);
        volume.gain.exponentialRampToValueAtTime(.13, start + .75);
        volume.gain.exponentialRampToValueAtTime(.0001, start + 4.4);
        oscillator.connect(volume).connect(output);
        oscillator.start(start); oscillator.stop(start + 4.5);
    }
}

type RecapMusic = { context: AudioContext; timer?: number };
type Props = { recap: SharedRecap; detail?: AnnualRecap; name?: string; image?: string };
export default function RecapStory({ recap, detail, name, image }: Props) {
    const [index, setIndex] = useState(0);
    const [sound, setSound] = useState(false);
    const [notice, setNotice] = useState('');
    const music = useRef<RecapMusic | null>(null);
    const touchStart = useRef<{ x: number; y: number } | null>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const fallback = '/hero_summer_house.jpg';
    const shownImage = image && /^https:\/\//.test(image) ? image : fallback;
    const slides = [
        { kicker: recap.inProgress ? 'Árið til þessa' : 'Ársuppgjör', title: String(recap.year), body: name || 'Árið í bústaðnum', className: 'cover' },
        { kicker: 'Bókaðar gistinætur', title: nf.format(recap.nights), body: nightsLabel(recap.nights), className: 'green' },
        { kicker: 'Ferðir í bústaðinn', title: nf.format(recap.stays), body: singular(recap.stays) ? 'bókun á tímabilinu' : 'bókanir á tímabilinu', className: 'gold' },
        ...(detail?.busiestMonth ? [{
            kicker: 'Annasamasti mánuðurinn',
            title: monthName.format(Date.UTC(2000, detail.busiestMonth.month, 1)),
            body: nf.format(detail.busiestMonth.nights) + ' ' + nightsLabel(detail.busiestMonth.nights), className: 'blue',
        }] : []),
        ...(detail?.most ? [{ kicker: 'Flestar persónulegar bókaðar gistinætur', title: nf.format(detail.most.nights), body: detail.most.names.join(', '), className: 'rose' }] : []),
        ...(detail?.fewest ? [{ kicker: 'Fæstar persónulegar bókaðar gistinætur', title: nf.format(detail.fewest.nights), body: detail.fewest.names.join(', '), className: 'blue' }] : []),
        ...(recap.waitingDays !== null ? [{ kicker: 'Þolinmóðust á innkaupalistanum núna', title: nf.format(recap.waitingDays), body: (detail?.shopping ? detail.shopping.label + ' · ' : '') + daysLabel(recap.waitingDays) + ' á listanum', className: 'rose' }] : []),
        { kicker: 'Bústaðurinn.is', title: 'Sjáumst í bústaðnum!', body: 'Vistaðu deilimynd af ársuppgjörinu.', className: 'green' },
    ];
    const slide = slides[index] ?? slides[0];
    function move(step: number) {
        const next = Math.min(Math.max(index + step, 0), slides.length - 1);
        if (next !== index) {
            setIndex(next);
            heading.current?.focus({ preventScroll: true });
        }
    }
    function stopSound() {
        const previous = music.current;
        music.current = null;
        if (previous) {
            window.clearInterval(previous.timer);
            void previous.context.close().catch(() => {});
        }
    }
    useEffect(() => stopSound, []);
    async function toggleSound() {
        if (music.current) { stopSound(); setSound(false); return; }
        setNotice('');
        if (!window.AudioContext) { setNotice('Hljóð er ekki tiltækt í þessum vafra.'); return; }
        const context = new AudioContext();
        const current: RecapMusic = { context };
        music.current = current;
        try {
            await context.resume();
            if (music.current !== current) return;
            const output = context.createGain();
            output.gain.value = .25; output.connect(context.destination);
            let n = 0;
            playChord(context, output, n++);
            current.timer = window.setInterval(() => playChord(context, output, n++), 4050);
            setSound(true);
        } catch {
            if (music.current !== current) return;
            stopSound(); setNotice('Ekki tókst að spila hljóð.');
        }
    }

    return <section className="recap-story" aria-label="Árið í bústaðnum"
        onKeyDown={event => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault(); move(event.key === 'ArrowRight' ? 1 : -1);
            }
        }}
        onTouchStart={event => {
            const touch = event.touches[0]; touchStart.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={event => {
            const start = touchStart.current; touchStart.current = null;
            const touch = event.changedTouches[0];
            if (start && touch && Math.abs(start.x - touch.clientX) > 55 &&
                Math.abs(start.y - touch.clientY) < Math.abs(start.x - touch.clientX)) move(start.x > touch.clientX ? 1 : -1);
        }}
        onTouchCancel={() => { touchStart.current = null; }}>
        <div className={'recap-slide ' + slide.className}>
            {slide.className === 'cover' && <img src={shownImage} alt="" referrerPolicy="no-referrer" onError={event => {
                if (!event.currentTarget.src.endsWith(fallback)) event.currentTarget.src = fallback;
            }} />}
            <div className="recap-rings" aria-hidden="true" />
            <div className="recap-progress" aria-hidden="true">{slides.map((_, i) => <span key={i} data-active={i <= index} />)}</div>
            <div className="recap-copy" aria-live="polite">
                <div className="recap-kicker">{slide.kicker}</div>
                <h2 ref={heading} tabIndex={-1} className={!/^\d[\d.]*$/.test(slide.title) ? 'recap-long' : undefined}>{slide.title}</h2>
                <p>{slide.body}</p>
            </div>
            <div className="recap-controls">
                <button type="button" onClick={() => move(-1)} disabled={index === 0} aria-label="Fyrra spjald"><ArrowLeft size={19} /></button>
                <span aria-label="Spjald">{index + 1} / {slides.length}</span>
                <button type="button" onClick={() => move(1)} disabled={index >= slides.length - 1} aria-label="Næsta spjald"><ArrowRight size={19} /></button>
                <button type="button" onClick={() => void toggleSound()} aria-pressed={sound} aria-label="Tónlist" title="Tónlist">
                    {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
                </button>
            </div>
        </div>
        <button className="recap-action" type="button" onClick={() => {
            setNotice('');
            void downloadRecap(recap).catch(() => setNotice('Ekki tókst að vista deilimyndina.'));
        }}><Download size={18} /> Sækja deilimynd (PNG)</button>
        {notice && <p role="status">{notice}</p>}
    </section>;
}
