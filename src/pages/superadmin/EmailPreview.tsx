import { useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { fillTemplate } from '@/utils/emailPreview';

interface EmailPreviewProps {
    subject: string;
    html: string;
    variables: Record<string, string>;
}

const WIDTHS = { desktop: 640, mobile: 375 } as const;

/**
 * Rendered preview of an email template with sample values. The HTML runs in an iframe with an
 * empty `sandbox`: no scripts, no forms, no access to the admin page (opaque origin), so a template
 * cannot do anything to the page that shows it.
 */
export default function EmailPreview({ subject, html, variables }: EmailPreviewProps) {
    const [width, setWidth] = useState<keyof typeof WIDTHS>('desktop');
    const filledSubject = fillTemplate(subject, variables)
        // the subject is plain text in a mail client: show entities as characters
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, '&');

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <dl className="text-sm space-y-1 min-w-0">
                    <div className="flex gap-2">
                        <dt className="text-grey-mid w-12 shrink-0">Frá</dt>
                        <dd className="mb-0">Bústaðurinn &lt;hallo@bustadurinn.is&gt;</dd>
                    </div>
                    <div className="flex gap-2">
                        <dt className="text-grey-mid w-12 shrink-0">Efni</dt>
                        <dd className="mb-0 font-semibold break-words">{filledSubject || '(ekkert efni)'}</dd>
                    </div>
                </dl>
                <div role="group" aria-label="Breidd forskoðunar" className="inline-flex rounded-md border border-stone-300 overflow-hidden text-sm">
                    {([['desktop', 'Tölva', Monitor], ['mobile', 'Sími', Smartphone]] as const).map(([key, label, Icon]) => (
                        <button
                            key={key}
                            type="button"
                            aria-pressed={width === key}
                            onClick={() => setWidth(key)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 transition-colors ${width === key ? 'bg-charcoal text-bone' : 'bg-white text-charcoal hover:bg-stone-50'}`}
                        >
                            <Icon className="w-4 h-4" aria-hidden="true" />
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="bg-stone-100 rounded-md p-3 md:p-4 overflow-x-auto">
                <iframe
                    title="Forskoðun á tölvupósti"
                    sandbox=""
                    srcDoc={fillTemplate(html, variables)}
                    className="block mx-auto bg-white border border-stone-200 rounded transition-[width] duration-200"
                    style={{ width: WIDTHS[width], maxWidth: '100%', height: 560 }}
                />
            </div>
            <p className="text-xs text-grey-mid mb-0">
                Sýnt með dæmigildum fyrir breyturnar. Póstforrit birta stundum stíla öðruvísi; sendu prufupóst til að sjá endanlega útgáfu.
            </p>
        </div>
    );
}
