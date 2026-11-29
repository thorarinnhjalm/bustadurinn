import MarketingLayout from '@/components/MarketingLayout';
import { Link } from 'react-router-dom';
import { ChevronLeft, ArrowRight, Users } from 'lucide-react';

const UPDATED_ISO = '2026-11-29';
const UPDATED_LABEL = 'nóvember 2026';

// What a written agreement between co-owners should cover. Deliberately general: no statute is
// cited, because the page gives practical guidance, not legal advice.
const AGREEMENT_POINTS = [
    { title: 'Eignarhlutir', text: 'Hver á hve stóran hlut. Samkomulag milli eigenda breytir ekki þinglýstum eignarhlutum, en það er gott að hafa þá skráða á sama stað.' },
    { title: 'Kostnaðarskipting', text: 'Hvort kostnaði er skipt jafnt eða eftir eignarhlut, hvað fer í hússjóð og hvenær er greitt.' },
    { title: 'Bókanir og stórhelgar', text: 'Hvernig helgum er skipt, hvað gerist ef tveir vilja sama tíma og hvernig stórhelgum eins og páskum og jólum er róterað.' },
    { title: 'Ákvarðanir', text: 'Hvaða ákvarðanir þurfa samþykki allra (t.d. stórar framkvæmdir eða útleiga) og hverjar má taka með meirihluta.' },
    { title: 'Sala eignarhluta', text: 'Hvort meðeigendur eigi forgang að kaupa hlut sem er seldur og hvernig verð er ákveðið.' },
    { title: 'Erfðir og skilnaður', text: 'Hvað verður um hlut eiganda sem fellur frá eða skilur. Þetta er oft það sem veldur mestum ágreiningi síðar.' },
    { title: 'Útleiga', text: 'Hvort húsið má leigja öðrum, hver fær tekjurnar og hvernig þær skiptast.' },
    { title: 'Ágreiningur', text: 'Hvernig leyst er úr ágreiningi áður en hann verður að deilu, t.d. með árlegum fundi eða hlutlausum aðila.' },
];

export default function SameignPage() {
    const structuredData = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Article",
                "headline": "Sumarhús í sameign: hvað á að semja um og hvernig á að skipta kostnaði og tíma",
                "description": "Leiðarvísir fyrir fjölskyldur og vini sem eiga sumarhús saman: skriflegt samkomulag, kostnaðarskipting, hússjóður og sanngjörn skipting helga.",
                "inLanguage": "is",
                "dateModified": UPDATED_ISO,
                "author": { "@type": "Organization", "name": "Bústaðurinn.is", "url": "https://www.bustadurinn.is" },
                "mainEntityOfPage": "https://www.bustadurinn.is/handbok/sameign"
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    { "@type": "ListItem", "position": 1, "name": "Heim", "item": "https://www.bustadurinn.is/" },
                    { "@type": "ListItem", "position": 2, "name": "Handbók", "item": "https://www.bustadurinn.is/handbok" },
                    { "@type": "ListItem", "position": 3, "name": "Sumarhús í sameign", "item": "https://www.bustadurinn.is/handbok/sameign" }
                ]
            }
        ]
    };

    return (
        <MarketingLayout
            title="Sumarhús í sameign: samkomulag, kostnaður og bókanir"
            description="Leiðarvísir fyrir þá sem eiga sumarhús saman: hvað á að vera í samkomulagi eigenda, hvernig á að skipta kostnaði og hvernig á að skipta helgum sanngjarnt."
            keywords="sumarhús í sameign, sameign sumarhús, sameignarsamningur sumarhús, kostnaðarskipting sumarhús, sumarbústaður í sameign"
            structuredData={structuredData}
            canonical="https://www.bustadurinn.is/handbok/sameign"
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
                        <Users aria-hidden="true" className="w-8 h-8 text-amber-ink mb-6" />
                        <h1 className="text-4xl md:text-5xl font-serif font-bold">Sumarhús í sameign</h1>
                        <p className="text-xl text-grey-dark leading-relaxed">
                            Fyrir fjölskyldur og vini sem eiga sumarhús saman: hvað er gott að semja um, hvernig er best að
                            skipta kostnaði og hvernig skiptið þið tímanum þannig að allir séu sáttir.
                        </p>
                        <p className="text-sm text-grey-mid mb-0">Uppfært: {UPDATED_LABEL}</p>
                    </div>
                </header>

                <div className="py-16 bg-bone">
                    <div className="container max-w-3xl mx-auto px-6 space-y-14">
                        <section aria-labelledby="samkomulag">
                            <h2 id="samkomulag" className="text-3xl font-serif font-bold mb-4">Gerið skriflegt samkomulag</h2>
                            <p className="text-grey-dark">
                                Flestur ágreiningur í sameign kemur upp þegar eitthvað óvænt gerist: einhver vill selja, stór
                                viðgerð kemur upp eða tveir vilja sömu helgina. Skriflegt samkomulag sem allir skrifa undir
                                meðan allt leikur í lyndi sparar mörg erfið samtöl. Það ætti að taka á þessu:
                            </p>
                            <dl className="mt-6 divide-y divide-stone-200 border-y border-stone-200">
                                {AGREEMENT_POINTS.map(p => (
                                    <div key={p.title} className="py-4 md:grid md:grid-cols-[12rem_1fr] md:gap-6">
                                        <dt className="font-semibold text-charcoal">{p.title}</dt>
                                        <dd className="text-grey-dark mb-0 mt-1 md:mt-0">{p.text}</dd>
                                    </div>
                                ))}
                            </dl>
                            <p className="text-sm text-grey-mid mt-4 mb-0">
                                Þetta er ekki lögfræðiráðgjöf. Fáið lögmann til að fara yfir samkomulagið, sérstaklega ákvæði um
                                sölu, erfðir og eignarhluti.
                            </p>
                        </section>

                        <section aria-labelledby="kostnadur">
                            <h2 id="kostnadur" className="text-3xl font-serif font-bold mb-4">Kostnaður og hússjóður</h2>
                            <p className="text-grey-dark">
                                Fastur kostnaður eins og fasteignagjöld, tryggingar og rafmagn fellur til hvort sem húsið er notað eða
                                ekki. Einfaldast er að allir leggi reglulega í sameiginlegan hússjóð og að gerð sé rekstraráætlun fyrir
                                árið, svo enginn þurfi að leggja út fyrir aðra.
                            </p>
                            <ul className="mt-4 space-y-2 text-grey-dark list-disc pl-5">
                                <li><strong className="text-charcoal">Jöfn skipting</strong> hentar þegar allir eiga jafnan hlut og nota húsið álíka mikið.</li>
                                <li><strong className="text-charcoal">Skipting eftir eignarhlut</strong> hentar þegar hlutirnir eru misstórir.</li>
                                <li><strong className="text-charcoal">Uppgjör í lok árs</strong> sýnir hver hefur greitt meira eða minna en sinn hlut.</li>
                            </ul>
                            <p className="text-grey-dark mt-4">
                                Nánar um <Link to="/handbok/fjarmal" className="underline hover:text-amber-ink">hússjóð og rekstraráætlun</Link>{' '}
                                og <Link to="/handbok/rafmagn" className="underline hover:text-amber-ink">hvað rafmagnið kostar</Link>.
                            </p>
                        </section>

                        <section aria-labelledby="timi">
                            <h2 id="timi" className="text-3xl font-serif font-bold mb-4">Sanngjörn skipting tíma</h2>
                            <p className="text-grey-dark">
                                Vinsælustu helgarnar eru fáar og allir vilja þær. Það sem virkar best er að bókanir séu á einum stað sem
                                allir sjá, að reglan um hvað gerist ef tveir vilja sama tíma sé ákveðin fyrirfram, og að stórhelgunum
                                (páskum, verslunarmannahelgi, jólum og áramótum) sé róterað svo enginn sitji einn að þeim ár eftir ár.
                            </p>
                            <p className="text-grey-dark mt-4">
                                Í Bústaðnum fáið þið viðvörun ef bókanir skarast og sanngirnisregla raðar meðeigendum fyrir stórhelgarnar.{' '}
                                <Link to="/handbok/bokunarkerfi" className="underline hover:text-amber-ink">Svona virkar bókunarkerfið</Link>.
                            </p>
                        </section>

                        <section aria-labelledby="vidhald">
                            <h2 id="vidhald" className="text-3xl font-serif font-bold mb-4">Viðhald og verkaskipting</h2>
                            <p className="text-grey-dark">
                                Þegar allir eiga húsið er hætt við að enginn beri ábyrgð á viðhaldinu. Sameiginlegur verkefnalisti og
                                gátlistar fyrir vor-opnun og vetrarfrágang tryggja að verkin gleymist ekki og að það sjáist hver tók hvað að sér.{' '}
                                <Link to="/handbok/vidhald" className="underline hover:text-amber-ink">Verkefnalisti og gátlistar</Link>.
                            </p>
                        </section>

                        <section aria-labelledby="samskipti">
                            <h2 id="samskipti" className="text-3xl font-serif font-bold mb-4">Samskipti</h2>
                            <ul className="space-y-2 text-grey-dark list-disc pl-5">
                                <li>Haldið allar upplýsingar um húsið á einum stað: lykla, WiFi, húsreglur og símanúmer.</li>
                                <li>Haldið stuttan fund einu sinni á ári um áætlun, stærri framkvæmdir og reglurnar.</li>
                                <li>Hafið fjármálin gagnsæ: þegar allir sjá stöðuna sjálfir þarf enginn að spyrja.</li>
                            </ul>
                        </section>
                    </div>
                </div>
            </article>

            <section className="py-16 bg-white border-t border-stone-200">
                <div className="container max-w-3xl mx-auto px-6">
                    <h2 className="text-2xl font-serif font-bold mb-6">Sjá einnig</h2>
                    <div className="grid md:grid-cols-2 gap-4">
                        <Link to="/handbok/uppsetning" className="block bg-stone-50 hover:bg-amber/10 rounded-md p-5 transition-colors">
                            <h3 className="text-lg font-bold text-charcoal mb-1">Hvernig á að setja upp kerfið</h3>
                            <p className="text-sm text-grey-dark mb-0">Stofnið húsið og bjóðið meðeigendum á fimm mínútum.</p>
                        </Link>
                        <Link to="/handbok/bokunarkerfi" className="block bg-stone-50 hover:bg-amber/10 rounded-md p-5 transition-colors">
                            <h3 className="text-lg font-bold text-charcoal mb-1">Bókunarkerfi fyrir sameignarhús</h3>
                            <p className="text-sm text-grey-dark mb-0">Sanngirnisregla og viðvörun ef bókanir skarast.</p>
                        </Link>
                    </div>
                </div>
            </section>

            <section className="bg-charcoal text-white py-20">
                <div className="container max-w-3xl mx-auto px-6 text-center">
                    <h2 className="text-3xl font-serif font-bold mb-4">Allt um sameignina á einum stað</h2>
                    <p className="text-xl text-stone-300 mb-8">Bókanir, hússjóður og verkefni, ókeypis fyrir alla eigendur.</p>
                    <Link to="/signup" className="btn btn-primary bg-amber text-charcoal hover:bg-amber/90 px-8 py-4 text-base inline-flex items-center gap-2">
                        Stofna ókeypis aðgang
                        <ArrowRight aria-hidden="true" className="w-5 h-5" />
                    </Link>
                </div>
            </section>
        </MarketingLayout>
    );
}
