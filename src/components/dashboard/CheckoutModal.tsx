import { useId, useState } from 'react';
import { Loader2, LogOut, Package } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import '@/styles/cabin-refresh.css';

// Stable default: an inline `checklist = []` default parameter would create a
// new array reference every render, and since the reset effect below keys on
// `checklist`, that would loop render -> effect -> setState -> render forever.
const NO_CHECKLIST: string[] = [];
const sameItems = (a: string[], b: string[]) => a === b || (a.length === b.length && a.every((item, i) => item === b[i]));

interface CheckoutModalProps {
    isOpen: boolean;
    onClose: () => void;
    loading: boolean;
    onCheckout: (checklist: Record<string, boolean>, suppliesOut: string[]) => void;
    message: string;
    onMessageChange: (msg: string) => void;
    checklist?: string[];
    supplyChecklist?: string[];
}

export default function CheckoutModal({
    isOpen,
    onClose,
    loading,
    onCheckout,
    message,
    onMessageChange,
    checklist = NO_CHECKLIST,
    supplyChecklist = NO_CHECKLIST
}: CheckoutModalProps) {
    const messageId = useId();
    const [openGuestbookInitially] = useState(() => !!message.trim());
    const supplyBaseId = useId();
    const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
    // Per supply item: true = "Á þrotum" (out), false/absent = "Til" (in stock, default).
    const [suppliesOutMap, setSuppliesOutMap] = useState<Record<string, boolean>>({});

    // Reset checked state whenever the modal (re)opens or the checklist changes,
    // so a previous checkout's ticks don't leak into the next one. Done during
    // render (tracking the previous inputs) rather than in an effect.
    const [prevInputs, setPrevInputs] = useState({ isOpen, checklist, supplyChecklist });
    if (
        prevInputs.isOpen !== isOpen ||
        !sameItems(prevInputs.checklist, checklist) ||
        !sameItems(prevInputs.supplyChecklist, supplyChecklist)
    ) {
        setPrevInputs({ isOpen, checklist, supplyChecklist });
        if (isOpen) {
            setCheckedItems({});
            setSuppliesOutMap({});
        }
    }

    const hasChecklist = checklist.length > 0;
    const hasSupplyChecklist = supplyChecklist.length > 0;

    const toggleItem = (item: string) => {
        setCheckedItems((prev) => ({ ...prev, [item]: !prev[item] }));
    };

    const handleConfirm = () => {
        // Report the full item -> checked map (including untouched items as
        // `false`), not just the ones the user actually clicked.
        const fullMap: Record<string, boolean> = Object.fromEntries(
            checklist.map((item) => [item, !!checkedItems[item]])
        );
        const suppliesOut = supplyChecklist.filter((item) => !!suppliesOutMap[item]);
        onCheckout(fullMap, suppliesOut);
    };

    return (
        <Modal
            open={isOpen}
            onClose={onClose}
            title="Skrá brottför"
            size="md"
            dismissible={!loading}
            footer={
                <div className="flex gap-3 w-full">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="flex-1 px-4 py-3 rounded-xl font-bold text-sm text-stone-600 hover:bg-stone-100 transition-colors"
                    >
                        Hætta við
                    </button>
                    <button
                        type="button"
                        onClick={handleConfirm}
                        disabled={loading}
                        className="flex-1 cabin-button text-sm disabled:opacity-60"
                    >
                        {loading ? <Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <LogOut size={16} aria-hidden="true" />}
                        Skrá brottför
                    </button>
                </div>
            }
        >
            <div className="space-y-4">
                {hasChecklist ? (
                    <fieldset className="cabin-checkout__section">
                        <legend>Gátlisti fyrir brottför</legend>
                        <p className="text-xs text-stone-600 mb-1">Merktu við það sem er búið. Gátlistinn er valfrjáls.</p>
                        {checklist.map((item) => (
                            <label key={item} className="flex min-h-11 items-center gap-3 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={!!checkedItems[item]}
                                    onChange={() => toggleItem(item)}
                                    className="w-4 h-4 shrink-0 accent-[#254c3e]"
                                />
                                <span className="text-sm text-stone-700 break-words min-w-0">{item}</span>
                            </label>
                        ))}
                    </fieldset>
                ) : (
                    <p className="cabin-checkout__section text-sm text-stone-600">
                        <strong>Mundu:</strong> Læsa hurðum, loka gluggum og taka ruslið.
                    </p>
                )}

                {hasSupplyChecklist && (
                    <fieldset className="cabin-checkout__section">
                        <legend><span className="inline-flex items-center gap-1.5"><Package size={15} aria-hidden="true" /> Er eitthvað á þrotum?</span></legend>
                        <p className="text-xs text-stone-600 mb-2">Það sem þú merkir „Á þrotum“ fer á innkaupalistann þegar þú skráir brottför.</p>
                        <div className="space-y-2">
                            {supplyChecklist.map((item, idx) => {
                                const isOut = !!suppliesOutMap[item];
                                const labelId = `${supplyBaseId}-${idx}`;
                                return (
                                    <div key={item} className="flex flex-wrap items-center justify-between gap-2">
                                        <span id={labelId} className="text-sm text-stone-700 break-words min-w-0">{item}</span>
                                        <div role="group" aria-labelledby={labelId} className="cabin-checkout__supply">
                                            <button type="button" aria-pressed={!isOut}
                                                onClick={() => setSuppliesOutMap(prev => ({ ...prev, [item]: false }))}>Til</button>
                                            <button type="button" aria-pressed={isOut}
                                                onClick={() => setSuppliesOutMap(prev => ({ ...prev, [item]: true }))}>Á þrotum</button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </fieldset>
                )}

                <details open={openGuestbookInitially} className="rounded-xl border border-stone-200">
                    <summary className="cursor-pointer min-h-11 px-3 py-3 font-semibold text-sm">
                        Skilaboð í gestabók <span className="font-normal text-stone-600">(valfrjálst)</span>
                    </summary>
                    <div className="px-3 pb-3">
                        <label htmlFor={messageId} className="sr-only">Skilaboð í gestabók (valfrjálst)</label>
                        <textarea
                            id={messageId}
                            value={message}
                            onChange={e => onMessageChange(e.target.value)}
                            placeholder="Takk fyrir okkur!"
                            className="w-full min-h-20 p-3 rounded-lg border border-stone-300 text-sm"
                        />
                    </div>
                </details>
            </div>
        </Modal>
    );
}
