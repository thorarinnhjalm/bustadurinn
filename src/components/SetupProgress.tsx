import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, Circle, ChevronRight, X } from 'lucide-react';
import type { House } from '@/types/models';

interface SetupProgressProps {
    house: House | null;
    onShowWalkthrough?: () => void;
}

interface SetupItem {
    id: string;
    label: string;
    isComplete: (house: House) => boolean;
    link?: string;
}

const SETUP_ITEMS: SetupItem[] = [
    {
        id: 'name',
        label: 'Nafn húss',
        isComplete: (h) => !!h.name && h.name.length > 0
    },
    {
        id: 'image',
        label: 'Mynd af húsi',
        isComplete: (h) => !!h.image_url && h.image_url.length > 0,
        link: '/settings'
    },
    {
        id: 'address',
        label: 'Heimilisfang',
        isComplete: (h) => !!h.address && h.address.length > 0,
        link: '/settings'
    },
    {
        id: 'wifi',
        label: 'WiFi upplýsingar',
        // Complete if has wifi info OR marked as no wifi available
        isComplete: (h) => !!h.wifi_ssid || !!h.wifi_password || h.no_wifi === true,
        link: '/settings'
    },
    {
        id: 'rules',
        label: 'Húsreglur',
        isComplete: (h) => !!h.house_rules && h.house_rules.length > 10,
        link: '/settings'
    }
];

export default function SetupProgress({ house, onShowWalkthrough }: SetupProgressProps) {
    const [isDismissed, setIsDismissed] = useState(false);

    // Check localStorage for dismissed state
    useEffect(() => {
        if (house) {
            const dismissed = localStorage.getItem(`setup_dismissed_${house.id}`);
            if (dismissed === 'true') {
                // eslint-disable-next-line react-hooks/set-state-in-effect
                setIsDismissed(true);
            }
        }
    }, [house]);

    const handleDismiss = () => {
        if (house) {
            localStorage.setItem(`setup_dismissed_${house.id}`, 'true');
        }
        setIsDismissed(true);
    };

    const handleUndismiss = () => {
        if (house) {
            localStorage.removeItem(`setup_dismissed_${house.id}`);
        }
        setIsDismissed(false);
    };

    if (!house) return null;

    const completedCount = SETUP_ITEMS.filter(item => item.isComplete(house)).length;
    const totalCount = SETUP_ITEMS.length;
    const percentage = Math.round((completedCount / totalCount) * 100);

    // Don't show if fully complete
    if (percentage === 100) return null;

    // Show subtle indicator when dismissed
    if (isDismissed) {
        return (
            <button
                type="button"
                onClick={handleUndismiss}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-stone-500 hover:text-amber-ink bg-stone-50 hover:bg-amber/10 border border-stone-100 rounded-full transition-colors"
                title="Smelltu til að opna uppsetningarhjálp"
            >
                <Circle size={6} aria-hidden="true" className="text-amber" />
                {percentage}% uppsett
            </button>
        );
    }

    return (
        <details key={house.id} className="rounded-xl border border-stone-200 bg-white">
            <summary className="cursor-pointer min-h-11 px-4 py-3 text-sm font-semibold text-charcoal">
                Uppsetning húss <span className="ml-2 font-normal text-stone-600">{completedCount} af {totalCount} lokið</span>
            </summary>
            <div className="px-4 pb-4 pt-2">

            <div className="flex items-start justify-between gap-3 mb-4">
                <div className="min-w-0">
                    <h3 className="font-serif font-bold text-lg text-charcoal">
                        Að klára uppsetningu
                    </h3>
                    <p className="text-sm text-stone-500">
                        {percentage}% tilbúið
                    </p>
                </div>
                {/* Guide link and dismiss share one row: same 40px height, same centre line, level with the title */}
                <div className="flex shrink-0 items-center -mt-2 -mr-3">
                    {onShowWalkthrough && (
                        <button
                            type="button"
                            onClick={onShowWalkthrough}
                            className="inline-flex h-10 items-center rounded-md px-1.5 text-amber-ink hover:text-amber-700 text-sm font-bold"
                        >
                            Sjá leiðbeiningar
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={handleDismiss}
                        className="inline-flex h-10 w-9 items-center justify-center rounded-md text-stone-500 hover:text-charcoal transition-colors"
                        title="Fela"
                        aria-label="Fela uppsetningarhjálp"
                    >
                        <X size={18} aria-hidden="true" />
                    </button>
                </div>
            </div>

            {/* Progress Bar */}
            <div
                role="progressbar"
                aria-label="Uppsetning húss"
                aria-valuenow={percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 bg-stone-100 rounded-full overflow-hidden mb-4"
            >
                <div
                    className="h-full bg-gradient-to-r from-amber to-amber-500 rounded-full transition-[width] duration-500"
                    style={{ width: `${percentage}%` }}
                />
            </div>

            {/* Items */}
            <div className="space-y-2">
                {SETUP_ITEMS.map(item => {
                    const isComplete = item.isComplete(house);
                    const itemClass = `w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors
                                ${isComplete
                                    ? 'text-stone-500 cursor-default'
                                    : 'text-charcoal hover:bg-amber/5 cursor-pointer group'
                                }`;
                    const content = (
                        <>
                            {isComplete ? (
                                <CheckCircle size={18} aria-hidden="true" className="text-emerald-500 flex-shrink-0" />
                            ) : (
                                <Circle size={18} aria-hidden="true" className="text-stone-300 flex-shrink-0" />
                            )}
                            <span className={`flex-1 text-sm ${isComplete ? 'line-through' : 'font-medium'}`}>
                                {item.label}
                                <span className="sr-only">{isComplete ? ' (lokið)' : ' (ólokið)'}</span>
                            </span>
                            {!isComplete && item.link && (
                                <ChevronRight size={16} aria-hidden="true" className="text-stone-300 group-hover:text-amber-ink" />
                            )}
                        </>
                    );
                    return !isComplete && item.link ? (
                        <Link key={item.id} to={item.link} className={itemClass}>
                            {content}
                        </Link>
                    ) : (
                        <div key={item.id} className={itemClass}>
                            {content}
                        </div>
                    );
                })}
            </div>
            </div>
        </details>
    );
}
