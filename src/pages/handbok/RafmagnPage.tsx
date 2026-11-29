import MarketingLayout from '@/components/MarketingLayout';
import { Link } from 'react-router-dom';
import { ChevronLeft, ArrowRight, Zap } from 'lucide-react';

// Figures checked in November 2026 against the sources listed at the bottom of the page.
// Update the ranges, the "Uppfært" date and dateModified together.
const UPDATED_ISO = '2026-11-29';
const UPDATED_LABEL = 'nóvember 2026';

const RANGES = [
    { season: 'Sumar', detail: 'Lítil kynding, enginn heitur pottur', range: 'um 5.000–10.000 kr.' },
    { season: 'Vetur, meðalkynding', detail: 'Haldið við 8–10 °C milli heimsókna, eða lítið og vel einangrað hús', range: 'um 15.000–30.000 kr.' },
    { season: 'Vetur, mikil kynding', detail: 'Haldið heitu allan mánuðinn og rafhitaður heitur pottur', range: 'um 30.000–60.000 kr. eða meira' },
];

const SOURCES = [
    {
        label: 'Orka náttúrunnar, verðskrá raforku (gildir frá 1. janúar 2026)',
        href: 'https://www.on.is/en/verdskrar',
    },
    {
        label: 'Stjórnarráðið, „Raforkukostnaður lækkar í dreifbýli og hjá heimilum á köldum svæðum“ (8. júlí 2026)',
        href: 'https://www.stjornarradid.is/efst-a-baugi/frettir/stok-frett/2026/07/08/Raforkukostnadur-laekkar-i-dreifbyli-og-hja-heimilum-a-koldum-svaedum-/',
    },
    {
        label: 'Byggðastofnun, Orkukostnaður heimila árið 2024',
        href: 'https://fludir.is/static/files/frettir/orkukostnadur-heimila-arid-2024.pdf',
    },
];

export default function RafmagnPage() {
    const structuredData = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Article",
                "headline": "Rafmagnsreikningur í sumarhúsi: meðalkostnaður og hvernig má lækka hann",
                "description": "Hvað kostar rafmagnið í rafkyntu sumarhúsi á mánuði, sumar og vetur, hvað ræður upphæðinni og hvernig má lækka reikninginn.",
                "inLanguage": "is",
                "dateModified": UPDATED_ISO,
                "author": { "@type": "Organization", "name": "Bústaðurinn.is", "url": "https://www.bustadurinn.is" },
                "mainEntityOfPage": "https://www.bustadurinn.is/handbok/rafmagn"
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    { "@type": "ListItem", "position": 1, "name": "Heim", "item": "https://www.bustadurinn.is/" },
                    { "@type": "ListItem", "position": 2, "name": "Handbók", "item": "https://www.bustadurinn.is/handbok" },
                    { "@type": "ListItem", "position": 3, "name": "Rafmagnsreikningur í sumarhúsi", "item": "https://www.bustadurinn.is/handbok/rafmagn" }
                ]
            }
        ]
    };

    return (
        <MarketingLayout
            title="Rafmagnsreikningur í sumarhúsi: meðalkostnaður og ráð"
            description="Hvað kostar rafmagnið í rafkyntu sumarhúsi á mánuði, sumar og vetur? Meðalkostnaður, hvað ræður upphæðinni og hvernig má lækka rafmagnsreikninginn."
            keywords="rafmagnsreikningur sumarhús, meðal rafmagnsreikningur, hár rafmagnsreikningur, rafmagn í sumarhús, rafmagnskostnaður sumarhús"
            structuredData={structuredData}
            canonical="https://www.bustadurinn.is/handbok/rafmagn"
        >
            <section className="bg-stone-50 border-b border-stone-200 py-4">
                <div className="container max-w-4xl mx-auto px-6">
                    <Link to="/handbok" className="flex items-center text-grey-mid hover:text-amber-ink transition-colors text-sm">
                        <ChevronLeft aria-hidden="true" className="w-4 h-4" />
                        <span>Til baka í handbók</span>
                    </Link>
                </div>
            </section>

            <article>
                <header className="py-16 bg-white">
                    <div className="container max-w-3xl mx-auto px-6">
                        <Zap aria-hidden="true" className="w-8 h-8 text-amber-ink mb-6" />
                        <h1 className="text-4xl md:text-5xl font-serif font-bold">Rafmagnsreikningur í sumarhúsi</h1>
                        <p className="text-xl text-grey-dark leading-relaxed">
                            Hvað kostar rafmagnið í rafkyntu sumarhúsi á mánuði, hvað ræður upphæðinni og hvernig má lækka
                            reikninginn? Tölurnar hér eru gróft mat, miðað við verð í {UPDATED_LABEL}.
                        </p>
                        <p className="text-sm text-grey-mid mb-0">Uppfært: {UPDATED_LABEL}</p>
                    </div>
                </header>

                <div className="py-16 bg-bone">
                    <div className="container max-w-3xl mx-auto px-6 space-y-14">
                        <section aria-labelledby="medal">
                            <h2 id="medal" className="text-3xl font-serif font-bold mb-6">Meðal rafmagnsreikningur á mánuði</h2>
                            <div className="bg-white border border-stone-200 rounded-md overflow-hidden">
                                <table className="w-full text-left">
                                    <caption className="sr-only">Gróft mat á mánaðarlegum rafmagnskostnaði í rafkyntu sumarhúsi</caption>
                                    <thead className="bg-stone-50 text-sm text-grey-mid">
                                        <tr>
                                            <th scope="col" className="px-5 py-3 font-semibold">Tímabil</th>
                                            <th scope="col" className="px-5 py-3 font-semibold">Á mánuði</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {RANGES.map(r => (
                                            <tr key={r.season} className="border-t border-stone-200 align-top">
                                                <th scope="row" className="px-5 py-4 font-normal">
                                                    <span className="block font-semibold text-charcoal">{r.season}</span>
                                                    <span className="block text-sm text-grey-dark">{r.detail}</span>
                                                </th>
                                                <td className="px-5 py-4 font-semibold whitespace-nowrap tabular-nums">{r.range}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <h3 className="text-xl font-bold mt-8 mb-3">Forsendur</h3>
                            <ul className="space-y-2 text-grey-dark list-disc pl-5">
                                <li>Rafkynt sumarhús, um 70 m², í dreifbýli.</li>
                                <li>
                                    Orkuverð um 11,4 kr. á kWst með virðisaukaskatti (almenn notkun í verðskrá Orku náttúrunnar frá 1. janúar 2026).
                                    Verð annarra raforkusala er nálægt þessu.
                                </li>
                                <li>
                                    Dreifing og flutningur í dreifbýli um 12–17 kr. á kWst með virðisaukaskatti, auk fastagjalds um 2.000–5.000 kr. á mánuði.
                                    Nákvæmt verð fer eftir dreifiveitu og veitusvæði.
                                </li>
                                <li>
                                    Orkuþörf til húshitunar er áætluð út frá viðmiði Byggðastofnunar: 140 m² einbýlishús þarf um 28.400 kWst á ári
                                    án varmadælu. Sumarhús sem er ekki haldið heitu allt árið þarf mun minna.
                                </li>
                                <li>
                                    Við fundum engar opinberar tölur um rafmagnsnotkun heitra potta. Matið gerir ráð fyrir 300–600 kWst á mánuði
                                    að vetri fyrir rafhitaðan pott sem er haldið heitum.
                                </li>
                            </ul>
                            <p className="text-grey-dark mt-4">
                                Besti mælikvarðinn er ykkar eigin reikningur: berið saman sömu mánuði milli ára frekar en sumar og vetur.
                            </p>
                        </section>

                        <section aria-labelledby="hvad-raedur">
                            <h2 id="hvad-raedur" className="text-3xl font-serif font-bold mb-6">Hvað ræður upphæðinni?</h2>
                            <ul className="space-y-4 text-grey-dark">
                                <li><strong className="text-charcoal">Hitastigið milli heimsókna.</strong> Kynding er langstærsti hluti reikningsins að vetri. Hús sem er haldið við 20 °C allan veturinn notar margfalt meira en hús sem er haldið rétt yfir frostmarki.</li>
                                <li><strong className="text-charcoal">Stærð og einangrun.</strong> Eldri og illa einangruð hús tapa hita hratt, sérstaklega í vindi.</li>
                                <li><strong className="text-charcoal">Heitur pottur.</strong> Rafhitaður pottur sem er heitur allan veturinn getur einn og sér bætt verulega við reikninginn.</li>
                                <li><strong className="text-charcoal">Varmadæla eða ekki.</strong> Byggðastofnun miðar við að varmadæla helmingi orkuþörf til húshitunar (14.200 í stað 28.400 kWst á ári í viðmiðunarhúsi sínu).</li>
                                <li><strong className="text-charcoal">Dreifiveita og raforkusali.</strong> Dreifingin er oft jafn stór hluti og orkan sjálf. Dreifikostnaður í dreifbýli lækkaði 1. júlí 2026 þegar jöfnun hans var aukin úr rúmum 60% í tæp 90%.</li>
                            </ul>
                        </section>

                        <section aria-labelledby="laekka">
                            <h2 id="laekka" className="text-3xl font-serif font-bold mb-6">Hvernig má lækka rafmagnsreikninginn?</h2>
                            <ol className="space-y-4 text-grey-dark list-decimal pl-5">
                                <li><strong className="text-charcoal">Lækkið hitann milli heimsókna.</strong> Haldið húsinu nógu heitu til að verjast frosti og rakaskemmdum og hitið upp skömmu áður en komið er, t.d. með fjarstýrðum hitastilli.</li>
                                <li><strong className="text-charcoal">Skoðið varmadælu.</strong> Hún getur helmingað orkuna sem fer í kyndingu, en stofnkostnaðurinn borgar sig hraðar í húsi sem er mikið notað að vetri.</li>
                                <li><strong className="text-charcoal">Hafið lok á pottinum og slökkvið milli heimsókna</strong> ef potturinn er rafhitaður og ekki notaður í margar vikur.</li>
                                <li><strong className="text-charcoal">Berið saman raforkusala.</strong> Hægt er að skipta um raforkusala; dreifiveitan breytist ekki við það.</li>
                                <li><strong className="text-charcoal">Fylgist með reikningnum mánaðarlega.</strong> Skyndileg hækkun getur bent til bilaðs hitastillis, leka eða ofns sem gleymdist.</li>
                            </ol>
                        </section>

                        <section aria-labelledby="nidurgreidslur">
                            <h2 id="nidurgreidslur" className="text-3xl font-serif font-bold mb-6">Gilda niðurgreiðslur til húshitunar?</h2>
                            <p className="text-grey-dark">
                                Reglurnar sem við fundum um niðurgreiðslur til húshitunar miða við íbúðarhúsnæði og fasta búsetu.
                                Við fundum ekki heimild fyrir því að þær nái til sumarhúsa. Ef húsið er notað til fastrar búsetu
                                er rétt að kanna stöðuna hjá Umhverfis- og orkustofnun.
                            </p>
                        </section>

                        <section aria-labelledby="skipta">
                            <h2 id="skipta" className="text-3xl font-serif font-bold mb-6">Að skipta rafmagnsreikningnum í sameign</h2>
                            <p className="text-grey-dark">
                                Þegar fleiri eiga húsið saman er algengast að skipta rafmagninu jafnt eða eftir eignarhlutföllum.
                                Í Bústaðnum skráið þið reikninginn í hússjóðinn og kerfið skiptir honum sjálfkrafa eftir þeim
                                eignarhlutföllum sem stjórnandi hússins stillir. Nánar um það í{' '}
                                <Link to="/handbok/fjarmal" className="underline hover:text-amber-ink">hússjóði og kostnaðarskiptingu</Link>.
                            </p>
                        </section>

                        <section aria-labelledby="heimildir" className="border-t border-stone-200 pt-8">
                            <h2 id="heimildir" className="text-xl font-serif font-bold mb-4">Heimildir</h2>
                            <ul className="space-y-2 text-sm text-grey-dark list-disc pl-5">
                                {SOURCES.map(s => (
                                    <li key={s.href}>
                                        <a href={s.href} target="_blank" rel="noopener noreferrer" className="underline hover:text-amber-ink">{s.label}</a>
                                        <span className="sr-only"> (opnast í nýjum flipa)</span>
                                    </li>
                                ))}
                            </ul>
                            <p className="text-sm text-grey-mid mt-4 mb-0">
                                Verð breytast. Upphæðirnar eru mat út frá þessum heimildum, ekki tilboð eða verðskrá.
                            </p>
                        </section>
                    </div>
                </div>
            </article>

            <section className="py-16 bg-white border-t border-stone-200">
                <div className="container max-w-3xl mx-auto px-6">
                    <h2 className="text-2xl font-serif font-bold mb-6">Sjá einnig</h2>
                    <div className="grid md:grid-cols-2 gap-4">
                        <Link to="/handbok/fjarmal" className="block bg-stone-50 hover:bg-amber/10 rounded-md p-5 transition-colors">
                            <h3 className="text-lg font-bold text-charcoal mb-1">Hússjóður og kostnaður</h3>
                            <p className="text-sm text-grey-dark mb-0">Rekstraráætlun og skipting kostnaðar milli eigenda.</p>
                        </Link>
                        <Link to="/handbok/sameign" className="block bg-stone-50 hover:bg-amber/10 rounded-md p-5 transition-colors">
                            <h3 className="text-lg font-bold text-charcoal mb-1">Sumarhús í sameign</h3>
                            <p className="text-sm text-grey-dark mb-0">Hvað á að semja um þegar margir eiga húsið saman.</p>
                        </Link>
                    </div>
                </div>
            </section>

            <section className="bg-charcoal text-white py-20">
                <div className="container max-w-3xl mx-auto px-6 text-center">
                    <h2 className="text-3xl font-serif font-bold mb-4">Haldið utan um rafmagnið saman</h2>
                    <p className="text-xl text-stone-300 mb-8">Skráið reikningana í hússjóðinn og látið kerfið skipta þeim.</p>
                    <Link to="/signup" className="btn btn-primary bg-amber text-charcoal hover:bg-amber/90 px-8 py-4 text-base inline-flex items-center gap-2">
                        Stofna ókeypis aðgang
                        <ArrowRight aria-hidden="true" className="w-5 h-5" />
                    </Link>
                </div>
            </section>
        </MarketingLayout>
    );
}
