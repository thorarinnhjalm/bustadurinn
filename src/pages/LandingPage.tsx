import { useNavigate, Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
    Calendar, CheckCircle, ArrowRight, Users,
    Home, Plus, Shield, Bell, Sparkles, CheckCircle2,
    TrendingUp, CheckSquare, Settings
} from 'lucide-react';
import MarketingLayout from '@/components/MarketingLayout';
import { useAppStore } from '@/store/appStore';
import NewsletterSignup from '@/components/NewsletterSignup';
import Testimonials from '@/components/landing/Testimonials';
import HolidayPriorityVisualizer from '@/components/landing/HolidayPriorityVisualizer';

import { whenPageUsable } from '@/utils/authBootstrap';
import type { Feedback } from '@/types/models';
// NewsletterPopup moved to MarketingLayout

export default function LandingPage() {
    const navigate = useNavigate();
    const { isAuthenticated, currentUser, isLoading } = useAppStore();
    const [reviews, setReviews] = useState<Feedback[]>([]);

    // Public sanitised copies (featured_feedback): readable by everyone. They
    // drive the on-page testimonials only, not structured data (see softwareAppSchema below).
    // Deferred until the page is usable (and skipped while prerendering): the service pulls in
    // Firestore, which must not compete with the first paint. <Testimonials> renders nothing
    // until a review exists; it sits below the hero, so its arrival only moves off-screen content.
    useEffect(() => {
        let cancelled = false;
        const cancelWait = whenPageUsable(() => {
            import('@/services/feedbackService')
                .then(({ feedbackService }) => feedbackService.getFeaturedFeedback())
                .then(data => {
                    if (!cancelled) setReviews(data);
                })
                .catch(() => {});
        });
        return () => {
            cancelled = true;
            cancelWait();
        };
    }, []);

    // Redirect if already logged in and has a house
    useEffect(() => {
        if (!isLoading && isAuthenticated && (currentUser?.house_ids?.length ?? 0) > 0) {
            navigate('/dashboard');
        }
    }, [isAuthenticated, currentUser, isLoading, navigate]);

    // JSON-LD Structured Data
    const softwareAppSchema = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "Bústaðurinn.is",
        "applicationCategory": "LifestyleApplication",
        "operatingSystem": "Web",
        "url": "https://www.bustadurinn.is/",
        "offers": {
            "@type": "Offer",
            "price": "0",
            "priceCurrency": "ISK",
            "availability": "https://schema.org/InStock"
        },
        // NO aggregateRating here on purpose. Reviews are only fetched when a
        // user is signed in (see the effect above), and crawlers never are —
        // so this previously emitted a hardcoded 5.0 from a single invented
        // rating to every search engine, which breaks Google's structured-data
        // policy on review markup. Restore it only if real, publicly-visible
        // review data is fetched for logged-out visitors too.
        "description": "Bókunarkerfi og bókunardagatal fyrir sameiginleg sumarhús í sameign. Einfaldar bókanir, sanngjarna skiptingu helga og gagnsæ fjármál fyrir íslenskar fjölskyldur."
    };

    // FAQ structured data for the landing page Q&A section
    const faqSchema = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": "Hvernig virka veðurviðvaranirnar?",
                "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Við notum veðurgögn frá Veðurstofunni. Ef þú átt bókun innan viku birtist veðurspá á yfirlitssíðunni, og þar sést líka staða helstu vega í nágrenninu (gögn frá Vegagerðinni). Kerfið framkvæmir líka daglega sjálfvirka athugun og sendir ýtitilkynningu og tilkynningu í appinu ef spáð er stormi, snjókomu, frosti, mikilli úrkomu eða hvassviðri fyrir bókanir sem hefjast innan þriggja daga."
                }
            },
            {
                "@type": "Question",
                "name": "Er erfitt að flytja gögn úr Excel?",
                "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Alls ekki. Þú byrjar á því að hlaða inn grunnupplýsingum og bjóða meðeigendum þínum. Það tekur innan við 5 mínútur að setja upp nýtt hús og flestar fjölskyldur eru komnar á fullt skrið strax fyrsta daginn."
                }
            },
            {
                "@type": "Question",
                "name": "Hvað ef ég hætti að nota kerfið?",
                "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Þú átt þín gögn og kerfið er ókeypis — engin binding og enginn uppsagnarfrestur. Ef þú vilt hætta getur þú eytt aðgangi og öllum tengdum gögnum í stillingunum hvenær sem er. Við trúum því að þú verðir áfram vegna gæðanna, ekki vegna þess að þú sért læst(ur) inni."
                }
            },
            {
                "@type": "Question",
                "name": "Hvað kostar kerfið?",
                "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Ekkert! Bústaðurinn.is er ókeypis og opið öllum. Þú getur boðið ótakmörkuðum fjölda meðeigenda og fjölskyldumeðlima í kerfið án nokkurs kostnaðar."
                }
            }
        ]
    };

    // Combine schemas into an array for the page
    const combinedSchema = [softwareAppSchema, faqSchema];

    const features = [
        {
            icon: Calendar,
            title: "Bókunardagatal",
            description: "Sjáðu strax hver er búinn að panta helgar. Einfalt og skýrt dagatal þar sem allir sjá. Engin ruglingur, bara góð samvinna."
        },
        {
            icon: Shield,
            title: "Sanngjörn skipting",
            description: "Innbyggð sanngirnisregla raðar meðeigendum fyrir stórhelgarnar fjórar — páska, verslunarmannahelgi, jól og áramót — svo enginn sitji einn að þeim ár eftir ár. „Stórhelgar\"-spjaldið á dagatalinu sýnir hvers réttur er hverju sinni."
        },
        {
            icon: Bell,
            title: "Tilkynningar",
            description: "Ýtitilkynningar í símann, bjalla í appinu og tölvupóstur þegar ný bókun dettur inn. Allir vita alltaf hvað er í gangi, án þess að þurfa að hringjast á."
        },
        {
            icon: TrendingUp,
            title: "Hússjóður",
            description: "Gagnsæ fjármál. Kerfið heldur sjálfkrafa utan um hússjóð og gerir allt skýrt og sanngjarnt. Þú ræður hverjir sjá fjármálin."
        }
    ];

    return (
        <MarketingLayout
            title="Bústaðurinn.is | Ókeypis app og bókunarkerfi fyrir sumarhús"
            description="Ókeypis app fyrir sumarhúsið þitt. Bókunardagatal, hússjóður, verkefnalisti og sanngirnisregla — allt á einum stað, beint í símanum. Engin binding."
            keywords="sumarhúsaforrit, sumarhús app, bókunarkerfi sumarhús, ókeypis sumarhús kerfi, hússjóður, sumarhús dagatal, skipulag sumarhúss, sumarhús í sameign, bókunardagatal"
            structuredData={combinedSchema}
        >

            {/* Hero Section */}
            <section className="relative flex flex-col justify-center pt-12 pb-24 lg:pt-20 lg:pb-32">
                {/* Background Decor - Mesh Gradient - Optimized */}
                <div className="absolute inset-0 bg-[#FDFCF8] overflow-hidden pointer-events-none">
                    <div className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] bg-gradient-to-br from-amber/20 to-transparent rounded-full blur-[80px] opacity-60 translate-z-0 will-change-transform"></div>
                    <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-gradient-to-tr from-stone-200/40 to-transparent rounded-full blur-[60px] opacity-60 translate-z-0 will-change-transform"></div>
                </div>

                <div className="container mx-auto px-6 relative z-10">
                    <div className="flex flex-col lg:flex-row items-center gap-16 lg:gap-24">
                        {/* Text Content */}
                        <div className="w-full lg:w-1/2 relative">
                            {/* Badge */}
                            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-8 animate-fade-in">
                                <div className="inline-flex items-center gap-2 bg-white/60 text-stone-600 border border-stone-200/50 px-4 py-1.5 rounded-full text-xs font-medium backdrop-blur-md shadow-sm">
                                    <Sparkles aria-hidden="true" className="w-3 h-3 text-amber-ink" />
                                    Ný kynslóð af bústaðakerfi
                                </div>
                            </div>

                            <h1 className="text-4xl sm:text-5xl md:text-7xl lg:text-[5.5rem] font-serif font-medium leading-[1.1] mb-8 text-charcoal tracking-tight">
                                Sumarbústaðurinn, <br />
                                <span className="text-amber-ink italic">eins og hann á að vera.</span>
                            </h1>

                            <p className="text-xl md:text-2xl mb-10 text-stone-600 leading-relaxed font-light max-w-xl">
                                Ókeypis app fyrir sumarhúsið þitt. Bókaðu daga, haltu utan um fjármál og skipulagðu viðhald — allt á einum stað, beint í símanum.
                            </p>

                            <div className="flex flex-col sm:flex-row gap-4 mb-12">
                                <Link
                                    to="/signup"
                                    className="btn btn-primary bg-charcoal hover:bg-black text-white text-lg px-8 py-4 h-auto shadow-[0_10px_30px_rgba(0,0,0,0.15)] hover:shadow-[0_20px_40px_rgba(0,0,0,0.2)] transform motion-safe:hover:-translate-y-1 transition-all duration-300 flex items-center justify-center gap-3 rounded-2xl group border-0"
                                >
                                    <div className="bg-white/10 p-2 rounded-full group-hover:bg-amber group-hover:text-charcoal transition-colors">
                                        <Home aria-hidden="true" className="w-5 h-5" />
                                    </div>
                                    <div className="text-left">
                                        <div className="text-xs text-white/60 font-medium uppercase tracking-wider">Byrjaðu strax</div>
                                        <div className="font-bold">Stofna aðgang — ókeypis</div>
                                    </div>
                                </Link>

                                <Link
                                    to="/prufa"
                                    className="btn btn-secondary bg-white/50 backdrop-blur-md border border-white/60 hover:bg-white text-stone-600 hover:text-charcoal text-lg px-8 py-4 h-auto shadow-sm hover:shadow-md transition-all rounded-2xl flex items-center justify-center gap-2"
                                >
                                    <Sparkles aria-hidden="true" className="w-5 h-5 opacity-60" />
                                    Skoða prufu-útgáfu (Engin skráning)
                                </Link>
                            </div>

                            <div className="flex items-center gap-8 text-sm text-stone-500 font-medium border-t border-stone-200/60 pt-8 max-w-md">
                                <div className="flex items-center gap-2">
                                    <CheckCircle aria-hidden="true" className="w-4 h-4 text-green-500" />
                                    <span>100% ókeypis</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <CheckCircle aria-hidden="true" className="w-4 h-4 text-green-500" />
                                    <span>Engin binding</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <CheckCircle aria-hidden="true" className="w-4 h-4 text-green-500" />
                                    <span>Virkar í öllum tækjum</span>
                                </div>
                            </div>
                        </div>

                        {/* Hero Visual - Phone Mockup */}
                        <div aria-hidden="true" className="w-full lg:w-1/2 relative perspective-1000 hidden lg:block">
                            {/* Blobs */}
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-amber/10 rounded-full blur-3xl -z-10 motion-safe:animate-pulse-slow"></div>

                            <div className="relative transform rotate-y-[-5deg] rotate-x-[5deg] motion-safe:hover:rotate-0 transition-all duration-700 ease-out z-10">
                                {/* Use a placeholder frame if no image, or a nice CSS mock */}
                                <div className="relative mx-auto border-gray-800 dark:border-gray-800 bg-gray-800 border-[14px] rounded-[2.5rem] h-[600px] w-[300px] shadow-xl">
                                    <div className="w-[148px] h-[18px] bg-gray-800 top-0 rounded-b-[1rem] left-1/2 -translate-x-1/2 absolute"></div>
                                    <div className="h-[32px] w-[3px] bg-gray-800 absolute -start-[17px] top-[72px] rounded-s-lg"></div>
                                    <div className="h-[46px] w-[3px] bg-gray-800 absolute -start-[17px] top-[124px] rounded-s-lg"></div>
                                    <div className="h-[46px] w-[3px] bg-gray-800 absolute -start-[17px] top-[178px] rounded-s-lg"></div>
                                    <div className="h-[64px] w-[3px] bg-gray-800 absolute -end-[17px] top-[142px] rounded-e-lg"></div>
                                    <div className="rounded-[2rem] overflow-hidden w-[272px] h-[572px] bg-white dark:bg-gray-800 relative">
                                        {/* Mock Screen Content */}
                                        <div className="bg-bone h-full w-full flex flex-col relative overflow-hidden">
                                            {/* Header */}
                                            <div className="bg-white p-6 pt-12 border-b border-stone-100 flex justify-between items-center">
                                                <div>
                                                    <div className="text-xs text-stone-500 font-medium">Bústaðurinn</div>
                                                    <div className="font-serif font-bold text-xl text-charcoal">Yfirlit</div>
                                                </div>
                                                <div className="w-8 h-8 bg-amber/10 rounded-full flex items-center justify-center">
                                                    <div className="w-4 h-4 bg-amber rounded-full"></div>
                                                </div>
                                            </div>

                                            {/* Content */}
                                            <div className="p-4 space-y-4">
                                                {/* Booking Card */}
                                                <div className="bg-white p-4 rounded-xl shadow-sm border border-stone-100">
                                                    <div className="flex justify-between items-start mb-2">
                                                        <span className="bg-green-100 text-green-700 text-[10px] font-bold px-2 py-0.5 rounded-full">Næsta helgi</span>
                                                        <span className="text-stone-500 text-xs">3 dagar</span>
                                                    </div>
                                                    <div className="font-bold text-charcoal">Jón & Sigga</div>
                                                    <div className="text-xs text-stone-500 flex items-center gap-1 mt-1">
                                                        <Calendar size={12} />
                                                        14. Júl - 17. Júl
                                                    </div>
                                                </div>

                                                {/* Task Card */}
                                                <div className="bg-white p-4 rounded-xl shadow-sm border border-stone-100">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center">
                                                            <CheckCircle size={14} className="text-stone-400" />
                                                        </div>
                                                        <div>
                                                            <div className="text-sm font-bold text-stone-600">Klárað verkefni</div>
                                                            <div className="text-xs text-stone-500 line-through">Mála pallinn</div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Floating 'Add' Button Mock */}
                                                <div className="absolute bottom-6 right-6 w-12 h-12 bg-charcoal rounded-full flex items-center justify-center shadow-lg text-white">
                                                    <Plus size={24} />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Floating Badges - Outside Phone */}
                                <div className="absolute right-0 top-24 bg-white/90 backdrop-blur-md p-4 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] border border-white/50 motion-safe:animate-float w-56 z-20">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-green-100 text-green-700 flex items-center justify-center">
                                            <CheckCircle2 size={20} />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-stone-900">Bókun staðfest</p>
                                            <p className="text-[10px] text-stone-500">Jón var að bóka helgina</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="absolute left-12 bottom-32 bg-white/90 backdrop-blur-md p-4 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] border border-white/50 motion-safe:animate-float-delayed w-64 z-20">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-amber/10 text-amber flex items-center justify-center">
                                            <Shield className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-stone-900">Sanngirnisregla</p>
                                            <p className="text-[10px] text-stone-500">Allir fá jafnan aðgang í sumar</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <p className="sr-only">Myndskreyting: yfirlitssíða appsins með næstu bókun og kláruðu verkefni.</p>
                    </div>
                </div>
            </section>


            {/* Testimonials Section (Dynamic) */}
            <Testimonials reviews={reviews} />

            {/* Features Preview */}
            <section className="py-24 bg-bone">
                <div className="container max-w-6xl mx-auto px-6">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl md:text-5xl font-serif mb-4">Allt sem þarf fyrir ánægjulega samveru</h2>
                        <p className="text-xl text-grey-dark max-w-2xl mx-auto">
                            Einfalt kerfi sem tryggir sanngjarna skiptingu og góða yfirsýn
                        </p>
                    </div>

                    <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
                        {features.map((feature, index) => (
                            <div key={index} className="bg-white p-8 rounded-xl shadow-sm hover:shadow-md transition-shadow">
                                <feature.icon aria-hidden="true" className="w-10 h-10 text-amber-ink mb-6" />
                                <h3 className="text-xl font-serif mb-3">{feature.title}</h3>
                                <p className="text-grey-dark leading-relaxed">
                                    {feature.description}
                                </p>
                            </div>
                        ))}
                    </div>

                    <div className="text-center">
                        <Link
                            to="/eiginleikar"
                            className="inline-flex items-center gap-2 text-charcoal font-semibold hover:text-amber-ink transition-colors text-lg group"
                        >
                            Sjá alla eiginleika og skjámyndir
                            <ArrowRight aria-hidden="true" className="w-5 h-5 motion-safe:group-hover:translate-x-1 transition-transform" />
                        </Link>
                    </div>
                </div>
            </section>

            {/* Fairness Rule Visualizer Section (New) */}
            <section className="py-24 bg-white border-y border-stone-100">
                <div className="container max-w-6xl mx-auto px-6">
                    <div className="text-center mb-16">
                        <div className="inline-flex items-center gap-2 bg-amber/10 text-amber-800 px-4 py-2 rounded-full text-sm font-bold mb-4">
                            <Shield aria-hidden="true" className="w-4 h-4" />
                            <span>Sanngirnisreglan</span>
                        </div>
                        <h2 className="text-4xl md:text-5xl font-serif mb-6">Hvernig virkar "Sanngirni"?</h2>
                        <p className="text-xl text-stone-500 max-w-2xl mx-auto">
                            Kerfið heldur utan um röðina fyrir stórhelgarnar fjórar — páska, verslunarmannahelgi, jól og áramót — og sýnir hvers réttur er hverju sinni í „Stórhelgar\"-spjaldinu á dagatalinu. Prófaðu að sjá hvernig röðin virkar hér að neðan.
                        </p>
                    </div>

                    <HolidayPriorityVisualizer />
                </div>
            </section>

            {/* Handbook Cross-links Section */}
            <section className="py-24 bg-bone">
                <div className="container max-w-6xl mx-auto px-6">
                    <div className="text-center mb-16">
                        <div className="text-amber-ink text-xs font-bold uppercase tracking-widest mb-3">Handbókin</div>
                        <h2 className="text-4xl md:text-5xl font-serif mb-4">Allt sem þú þarft að vita um sameignina</h2>
                        <p className="text-xl text-grey-dark max-w-2xl mx-auto">
                            Ítarlegar leiðbeiningar um hvernig best er að reka sumarhús í sameign — frá fyrsta degi.
                        </p>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        <Link
                            to="/handbok/bokunarkerfi"
                            className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow group"
                        >
                            <Calendar aria-hidden="true" className="w-8 h-8 text-amber-ink mb-4" />
                            <h3 className="font-serif text-lg mb-2 group-hover:text-amber-ink transition-colors">Bókunarkerfi og sanngirni</h3>
                            <p className="text-sm text-grey-dark leading-relaxed">
                                Hvernig meðeigendur skipta stórhelgunum fjórum sín á milli án árekstra.
                            </p>
                        </Link>

                        <Link
                            to="/handbok/fjarmal"
                            className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow group"
                        >
                            <TrendingUp aria-hidden="true" className="w-8 h-8 text-amber-ink mb-4" />
                            <h3 className="font-serif text-lg mb-2 group-hover:text-amber-ink transition-colors">Hússjóður og fjármál</h3>
                            <p className="text-sm text-grey-dark leading-relaxed">
                                Skipting sameiginlegs kostnaðar, rafmagns og annarra útgjalda milli eigenda.
                            </p>
                        </Link>

                        <Link
                            to="/handbok/vidhald"
                            className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow group"
                        >
                            <Settings aria-hidden="true" className="w-8 h-8 text-amber-ink mb-4" />
                            <h3 className="font-serif text-lg mb-2 group-hover:text-amber-ink transition-colors">Viðhald og árstíðaverk</h3>
                            <p className="text-sm text-grey-dark leading-relaxed">
                                Vor-opnun, vetrarfrágangur og önnur árstíðabundin verkefni í sumarhúsinu.
                            </p>
                        </Link>

                        <Link
                            to="/handbok/uppsetning"
                            className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow group"
                        >
                            <Users aria-hidden="true" className="w-8 h-8 text-amber-ink mb-4" />
                            <h3 className="font-serif text-lg mb-2 group-hover:text-amber-ink transition-colors">Að stofna til sameignar</h3>
                            <p className="text-sm text-grey-dark leading-relaxed">
                                Skref fyrir skref leiðbeiningar um að setja upp sameign frá grunni.
                            </p>
                        </Link>
                    </div>
                </div>
            </section>

            {/* Marketplace Promo Section (NEW) */}
            <section className="py-24 bg-charcoal text-white relative overflow-hidden">
                <div aria-hidden="true" className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1516934891124-766723223126?q=80&w=2069')] bg-cover bg-center opacity-10" style={{ contentVisibility: 'auto' }}></div>
                <div className="container max-w-6xl mx-auto px-6 relative z-10">
                    <div className="flex flex-col md:flex-row items-center gap-12">
                        <div className="w-full md:w-1/2">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber text-charcoal text-sm font-bold mb-6">
                                <Sparkles aria-hidden="true" className="w-4 h-4" />
                                <span>Nýtt á Bústaðurinn.is</span>
                            </div>
                            <h2 className="text-4xl md:text-5xl font-serif font-bold mb-6 leading-tight text-white">
                                Torgið: <span className="text-amber">Þjónusta</span> við dyrnar
                            </h2>
                            <p className="text-xl text-stone-300 mb-8 leading-relaxed font-light">
                                Vantar þig snjómokstur, pípulagningamann eða einhvern til að þrífa?
                                Á Torginu finnur þú þjónustuaðila í nágrenninu við bústaðinn þinn.
                            </p>

                            <ul className="space-y-4 mb-10">
                                <li className="flex items-center gap-3">
                                    <div className="p-1 rounded bg-amber/20 text-amber"><CheckCircle aria-hidden="true" className="w-5 h-5" /></div>
                                    <span className="text-lg">Finndu snjómokstur í þínu hverfi</span>
                                </li>
                                <li className="flex items-center gap-3">
                                    <div className="p-1 rounded bg-amber/20 text-amber"><CheckCircle aria-hidden="true" className="w-5 h-5" /></div>
                                    <span className="text-lg">Skoðaðu einkunnir og umsagnir</span>
                                </li>
                                <li className="flex items-center gap-3">
                                    <div className="p-1 rounded bg-amber/20 text-amber"><CheckCircle aria-hidden="true" className="w-5 h-5" /></div>
                                    <span className="text-lg">Hafðu beint samband við verktaka</span>
                                </li>
                            </ul>

                            <div className="flex gap-4">
                                <Link
                                    to="/torgid"
                                    className="btn btn-primary bg-amber text-charcoal hover:bg-white hover:text-charcoal px-8 py-4 text-lg"
                                >
                                    Skoða Torgið
                                </Link>
                                <Link
                                    to="/verktakar"
                                    className="btn btn-ghost border border-white/20 text-white hover:bg-white/10 px-8 py-4 text-lg"
                                >
                                    Skráðu þjónustu (Frítt)
                                </Link>
                            </div>
                        </div>

                        {/* Visual for Marketplace */}
                        <div className="w-full md:w-1/2">
                            <p className="sr-only">Myndskreyting: dæmi um þjónustuaðila á Torginu með einkunnum, til dæmis snjómokstur, þrif og rafvirkja.</p>
                            <div aria-hidden="true" className="card bg-white text-charcoal p-6 transform rotate-2 motion-safe:hover:rotate-0 transition-transform duration-500 shadow-2xl">
                                <div className="flex items-center gap-3 mb-4 pb-4 border-b border-stone-100">
                                    <div className="w-10 h-10 rounded-full bg-stone-100 flex items-center justify-center">
                                        <Home className="w-5 h-5 text-stone-400" />
                                    </div>
                                    <div>
                                        <div className="font-bold">Hverfið mitt</div>
                                        <div className="text-xs text-stone-500">Grímsnes og Grafningur</div>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    {[
                                        { name: 'Gunnar Snjómokstur', stars: '5.0', job: 'Snjómokstur' },
                                        { name: 'Bústaðaþrif ehf.', stars: '4.8', job: 'Þrif & Umsjón' },
                                        { name: 'Rafvirkni Suðurlands', stars: '4.9', job: 'Rafvirki' }
                                    ].map((item, i) => (
                                        <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-stone-50 hover:bg-amber/5 transition-colors border border-transparent hover:border-amber/20">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-charcoal text-white flex items-center justify-center font-bold text-sm">
                                                    {item.name[0]}
                                                </div>
                                                <div>
                                                    <div className="font-bold text-sm">{item.name}</div>
                                                    <div className="text-xs text-stone-500">{item.job}</div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 text-xs font-bold text-amber-ink">
                                                <Sparkles className="w-3 h-3 fill-current" /> {item.stars}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* How it Works */}
            <section className="py-24 bg-white">
                <div className="container max-w-6xl mx-auto px-6">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl md:text-5xl font-serif mb-4">Einfalt að byrja</h2>
                        <p className="text-xl text-grey-dark">Það tekur styttri tíma að setja upp húsið en að hita pottinn.</p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-12 relative">
                        {/* Connecting Line (Desktop) */}
                        <div className="hidden md:block absolute top-24 left-1/4 right-1/4 h-0 border-t-2 border-dashed border-stone-200 -z-10"></div>

                        <div className="text-center space-y-4">
                            <div className="w-16 h-16 bg-amber text-charcoal rounded-full flex items-center justify-center text-2xl font-bold mx-auto shadow-lg">1</div>
                            <h3 className="text-xl font-bold">Stofnaðu aðgang</h3>
                            <p className="text-grey-dark">Þú skráir þig inn og gefur húsinu nafn. Algjörlega ókeypis — enginn falinn kostnaður.</p>
                        </div>

                        <div className="text-center space-y-4">
                            <div className="w-16 h-16 bg-amber text-charcoal rounded-full flex items-center justify-center text-2xl font-bold mx-auto shadow-lg">2</div>
                            <h3 className="text-xl font-bold">Bjóddu fjölskyldunni</h3>
                            <p className="text-grey-dark">Sendu hlekk á mömmu, pabba og systkinin. Þau skrá sig inn á 10 sekúndum.</p>
                        </div>

                        <div className="text-center space-y-4">
                            <div className="w-16 h-16 bg-amber text-charcoal rounded-full flex items-center justify-center text-2xl font-bold mx-auto shadow-lg">3</div>
                            <h3 className="text-xl font-bold">Njóttu samverustundarinnar</h3>
                            <p className="text-grey-dark">Allir sjá bókanir strax. Allt skýrt, allt sanngjarnt. Meiri tími fyrir fjölskylduna.</p>
                        </div>
                    </div>
                </div>
            </section>
            <section className="py-24 bg-stone-100 overflow-hidden border-y border-stone-200">
                <div className="container max-w-6xl mx-auto px-6">
                    <div className="flex flex-col lg:flex-row items-center gap-16">
                        {/* Mockup */}
                        <div className="w-full lg:w-1/2 relative">
                            {/* Decorative Blobs */}
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 md:w-96 md:h-96 bg-amber/20 rounded-full blur-3xl z-0"></div>

                            {/* Phone Mockup Frame (CSS) */}
                            <div aria-hidden="true" className="relative z-10 mx-auto w-[280px] md:w-[320px] aspect-[9/19.5] bg-charcoal rounded-[3rem] p-3 shadow-2xl ring-8 ring-charcoal/10 transform rotate-[-2deg] motion-safe:hover:rotate-0 transition-transform duration-500">
                                {/* Speaker/Sensors */}
                                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-charcoal rounded-b-2xl z-20"></div>

                                <div className="w-full h-full bg-[#FDFCF8] rounded-[2.5rem] overflow-hidden relative shadow-inner flex flex-col">
                                    {/* Mockup Header */}
                                    <div className="bg-[#1a1a1a]/5 p-6 pb-4 pt-10">
                                        <div className="flex justify-between items-center mb-4">
                                            <div className="w-8 h-8 rounded-full bg-[#1a1a1a] flex items-center justify-center text-white text-xs font-bold">ME</div>
                                            <div className="flex gap-2">
                                                <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-stone-400"><Users size={14} /></div>
                                                <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-stone-400"><Calendar size={14} /></div>
                                            </div>
                                        </div>
                                        <div className="text-amber-ink text-xs font-bold uppercase tracking-widest mb-1">Góðan daginn</div>
                                        <div className="text-2xl font-serif font-bold text-[#1a1a1a]">Fjölskyldan</div>
                                        <div className="flex gap-2 mt-2 text-xs font-medium text-grey-dark">
                                            <span className="flex items-center gap-1"><Calendar size={12} className="text-amber" /> 12°C</span>
                                            <span>•</span>
                                            <span>Heiðskírt</span>
                                        </div>
                                    </div>

                                    {/* Mockup Body */}
                                    <div className="flex-1 p-4 space-y-4 overflow-hidden relative">
                                        {/* Next Booking Card (Mock) */}
                                        <div className="bg-white p-4 rounded-xl border border-stone-100 shadow-sm relative overflow-hidden">
                                            <div className="absolute top-0 left-0 w-1 h-full bg-amber"></div>
                                            <div className="flex justify-between items-start mb-3">
                                                <span className="bg-stone-100 text-stone-600 px-2 py-0.5 rounded text-[10px] font-bold uppercase">Eftir 3 daga</span>
                                            </div>
                                            <h4 className="font-serif font-bold text-[#1a1a1a] text-lg mb-1">Jón & Sigga</h4>
                                            <p className="text-xs text-stone-500 mb-3">15. - 17. júlí • Helgarferð</p>
                                            <div className="flex -space-x-2">
                                                <div className="w-6 h-6 rounded-full bg-stone-200 border-2 border-white"></div>
                                                <div className="w-6 h-6 rounded-full bg-stone-300 border-2 border-white"></div>
                                            </div>
                                        </div>

                                        {/* Tasks Preview */}
                                        <div>
                                            <div className="flex justify-between items-center mb-2">
                                                <h5 className="font-serif font-bold text-[#1a1a1a]">Verkefni</h5>
                                                <span className="text-[10px] text-amber-ink font-bold">Sjá öll</span>
                                            </div>
                                            <div className="bg-white rounded-xl border border-stone-100 p-1 divide-y divide-stone-50">
                                                <div className="flex items-center gap-3 p-3">
                                                    <div className="w-4 h-4 rounded border-2 border-[#e8b058] flex items-center justify-center"></div>
                                                    <div className="flex-1">
                                                        <p className="text-xs font-bold text-[#1a1a1a]">Klippa grasið</p>
                                                        <p className="text-[10px] text-stone-500">Jón Jónsson</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3 p-3">
                                                    <div className="w-4 h-4 rounded border-2 border-stone-200 flex items-center justify-center">
                                                        <CheckSquare size={10} className="text-stone-300" />
                                                    </div>
                                                    <div className="flex-1">
                                                        <p className="text-xs font-bold text-stone-500 line-through">Mála pallinn</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Mockup Nav */}
                                    <div className="bg-white border-t border-stone-100 p-3 px-6 flex justify-between items-center">
                                        <Home size={20} className="text-[#1a1a1a]" />
                                        <Calendar size={20} className="text-stone-300" />
                                        <div className="w-8 h-8 bg-[#1a1a1a] rounded-full flex items-center justify-center -mt-8 border-4 border-[#FDFCF8]">
                                            <Plus size={16} className="text-white" />
                                        </div>
                                        <CheckSquare size={20} className="text-stone-300" />
                                        <Settings size={20} className="text-stone-300" />
                                    </div>
                                </div>
                            </div>
                            <p className="sr-only">Myndskreyting: forsíða appsins í síma með næstu bókun og verkefnalista.</p>
                        </div>

                        {/* Text Content */}
                        <div className="w-full lg:w-1/2 space-y-8">
                            <div>
                                <h2 className="text-4xl md:text-5xl font-serif mb-6 leading-tight">Sumarhúsið í vasanum</h2>
                                <p className="text-xl text-stone-600 leading-relaxed font-light">
                                    Við höfum hannað Bústaðinn til að vera alltaf við höndina. Ekki bara vefsíða, heldur öflugt tól sem einfaldar lífið í hvert sinn sem þú hugsar um sumarhúsið.
                                </p>
                            </div>

                            <ul className="space-y-6">
                                <li className="flex items-start gap-4 group">
                                    <div className="mt-1 w-10 h-10 rounded-full bg-amber/10 flex items-center justify-center shrink-0 group-hover:bg-amber group-hover:text-charcoal transition-colors">
                                        <CheckCircle aria-hidden="true" className="w-5 h-5 text-amber-ink group-hover:text-inherit" />
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold mb-1">Settu sumarhúsið á símann þinn</h3>
                                        <p className="text-grey-dark">Bættu Bústaðnum á heimaskjáinn þinn á augabragði. Engin þörf á App Store – virkar eins og app, beint í gegnum vafrann.</p>
                                    </div>
                                </li>
                                <li className="flex items-start gap-4 group">
                                    <div className="mt-1 w-10 h-10 rounded-full bg-amber/10 flex items-center justify-center shrink-0 group-hover:bg-amber group-hover:text-charcoal transition-colors">
                                        <CheckCircle aria-hidden="true" className="w-5 h-5 text-amber-ink group-hover:text-inherit" />
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold mb-1">Rauntíma tilkynningar</h3>
                                        <p className="text-grey-dark">Fáðu tilkynningu um leið og einhver bókar næstu helgi, bætir við á innkaupalistann eða þegar nýtt verkefni er stofnað.</p>
                                    </div>
                                </li>
                                <li className="flex items-start gap-4 group">
                                    <div className="mt-1 w-10 h-10 rounded-full bg-amber/10 flex items-center justify-center shrink-0 group-hover:bg-amber group-hover:text-charcoal transition-colors">
                                        <CheckCircle aria-hidden="true" className="w-5 h-5 text-amber-ink group-hover:text-inherit" />
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold mb-1">Allt á hreinu á staðnum</h3>
                                        <p className="text-grey-dark">Skráðu komu, athugaðu veðurspána eða finndu WiFi lykilorðið með einum smelli þegar þú mætir í bústaðinn.</p>
                                    </div>
                                </li>
                                <li className="flex items-start gap-4 group">
                                    <div className="mt-1 w-10 h-10 rounded-full bg-amber/10 flex items-center justify-center shrink-0 group-hover:bg-amber group-hover:text-charcoal transition-colors">
                                        <CheckCircle aria-hidden="true" className="w-5 h-5 text-amber-ink group-hover:text-inherit" />
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold mb-1">Virkar líka ótengt</h3>
                                        <p className="text-grey-dark">Dagatal, verkefni og innkaupalisti eru læsileg þó ekkert netsamband sé í bústaðnum — breytingar samstillast sjálfkrafa þegar samband næst á ný.</p>
                                    </div>
                                </li>
                            </ul>

                            <div className="pt-4">
                                <Link
                                    to="/signup"
                                    className="btn btn-primary text-lg px-8 py-4 flex items-center gap-2 group"
                                >
                                    Byrjaðu að nota kerfið
                                    <ArrowRight aria-hidden="true" className="w-5 h-5 motion-safe:group-hover:translate-x-1 transition-transform" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Free Section */}
            <section className="py-24 bg-white">
                <div className="container max-w-5xl mx-auto px-6">
                    <h2 className="text-center text-4xl font-serif mb-4">Ókeypis — fyrir alla</h2>
                    <p className="text-center text-grey-mid mb-16 max-w-2xl mx-auto">Bústaðurinn.is er ókeypis og opið öllum. Enginn falinn kostnaður, engin áskrift, engin binding.</p>

                    <div className="max-w-2xl mx-auto">
                        <div className="card relative ring-4 ring-amber transform motion-safe:hover:-translate-y-1 transition-transform bg-white overflow-hidden">
                            <div className="text-center mb-8 pt-4">
                                <h3 className="text-2xl font-serif mb-2">Allir eiginleikar</h3>
                                <div className="flex flex-col items-center">
                                    <div className="text-5xl font-bold font-serif mb-2 text-charcoal">0 kr <span className="text-base font-normal text-grey-mid">/ alltaf</span></div>
                                </div>
                                <p className="text-sm text-charcoal/80 bg-amber/10 inline-block px-3 py-1 rounded">
                                    Ókeypis að eilífu
                                </p>
                            </div>

                            <ul className="space-y-4 mb-8">
                                <li className="flex items-center gap-3">
                                    <CheckCircle aria-hidden="true" className="w-5 h-5 text-amber-ink flex-shrink-0" />
                                    <span className="font-bold">Ótakmarkaður fjöldi notenda</span>
                                </li>
                                <li className="flex items-center gap-3">
                                    <CheckCircle aria-hidden="true" className="w-5 h-5 text-amber-ink flex-shrink-0" />
                                    <span>Bókunardagatal og sanngirnisregla</span>
                                </li>
                                <li className="flex items-center gap-3">
                                    <CheckCircle aria-hidden="true" className="w-5 h-5 text-amber-ink flex-shrink-0" />
                                    <span>Hússjóður og fjármálayfirlit</span>
                                </li>
                                <li className="flex items-center gap-3">
                                    <CheckCircle aria-hidden="true" className="w-5 h-5 text-amber-ink flex-shrink-0" />
                                    <span>Verkefnastjórnun og tilkynningar</span>
                                </li>
                                <li className="flex items-center gap-3">
                                    <CheckCircle aria-hidden="true" className="w-5 h-5 text-amber-ink flex-shrink-0" />
                                    <span>Veðurviðvaranir og gestaaðgangur</span>
                                </li>
                                <li className="flex items-center gap-3">
                                    <CheckCircle aria-hidden="true" className="w-5 h-5 text-amber-ink flex-shrink-0" />
                                    <span>Gátlistar, árbók og virkar ótengt (offline)</span>
                                </li>
                            </ul>

                            <Link to="/signup" className="btn btn-primary bg-amber text-charcoal w-full py-4 text-lg shadow-lg shadow-amber/20 border-0">
                                Stofna ókeypis aðgang
                            </Link>
                        </div>
                    </div>
                </div>
            </section>


            {/* Newsletter Section */}
            <section className="py-24 bg-bone relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-stone-200 to-transparent"></div>
                <div className="container mx-auto px-6">
                    <div className="text-center mb-12">
                        <h2 className="text-3xl md:text-4xl font-serif mb-4">Langar þig að byrja strax?</h2>
                        <p className="text-stone-500 max-w-xl mx-auto mb-8">
                            Stofnaðu ókeypis aðgang og sjáðu hvernig kerfið gagnast ykkur. Enginn falinn kostnaður.
                        </p>
                        <Link
                            to="/signup"
                            className="btn btn-primary mb-12 px-10 py-4 text-lg"
                        >
                            Stofna ókeypis aðgang
                        </Link>
                        <div className="relative">
                            <div className="absolute inset-0 flex items-center">
                                <span className="w-full border-t border-stone-200" />
                            </div>
                            <div className="relative flex justify-center text-sm">
                                <span className="px-4 bg-bone text-stone-500 uppercase tracking-widest font-bold">Eða fylgstu með nýjungum</span>
                            </div>
                        </div>
                    </div>
                    <NewsletterSignup />
                </div>
            </section>

            {/* Q&A Section */}
            <section className="py-24 bg-white border-t border-stone-100">
                <div className="container max-w-4xl mx-auto px-6">
                    <h2 className="text-3xl md:text-4xl font-serif text-center mb-16">Algengar spurningar</h2>

                    <div className="space-y-8">
                        <div>
                            <h3 className="text-xl font-bold mb-3">Hvernig virka veðurviðvaranirnar?</h3>
                            <p className="text-stone-600 leading-relaxed font-light">
                                Við notum veðurgögn frá Veðurstofunni. Ef þú átt bókun innan viku birtist veðurspá á yfirlitssíðunni, og þar sést líka staða helstu vega í nágrenninu (gögn frá Vegagerðinni). Kerfið framkvæmir líka daglega sjálfvirka athugun og sendir ýtitilkynningu og tilkynningu í appinu ef spáð er stormi, snjókomu, frosti, mikilli úrkomu eða hvassviðri fyrir bókanir sem hefjast innan þriggja daga.
                            </p>
                        </div>

                        <div>
                            <h3 className="text-xl font-bold mb-3">Er erfitt að flytja gögn úr Excel?</h3>
                            <p className="text-stone-600 leading-relaxed font-light">
                                Alls ekki. Þú byrjar á því að hlaða inn grunnupplýsingum og bjóða meðeigendum þínum. Það tekur innan við 5 mínútur að setja upp nýtt hús og flestar fjölskyldur eru komnar á fullt skrið strax fyrsta daginn.
                            </p>
                        </div>

                        <div>
                            <h3 className="text-xl font-bold mb-3">Hvað ef ég hætti að nota kerfið?</h3>
                            <p className="text-stone-600 leading-relaxed font-light">
                                Þú átt þín gögn og kerfið er ókeypis — engin binding og enginn uppsagnarfrestur. Ef þú vilt hætta getur þú eytt aðgangi og öllum tengdum gögnum í stillingunum hvenær sem er. Við trúum því að þú verðir áfram vegna gæðanna, ekki vegna þess að þú sért læst(ur) inni.
                            </p>
                        </div>

                        <div>
                            <h3 className="text-xl font-bold mb-3">Hvað kostar kerfið?</h3>
                            <p className="text-stone-600 leading-relaxed font-light">
                                Ekkert! Bústaðurinn.is er ókeypis og opið öllum. Þú getur boðið ótakmörkuðum fjölda meðeigenda og fjölskyldumeðlima í kerfið án nokkurs kostnaðar.
                            </p>
                        </div>
                    </div>

                    <div className="text-center mt-12">
                        <a href="/spurt-og-svarad" className="text-amber-ink hover:underline font-medium">
                            Sjá allar spurningar og svör →
                        </a>
                    </div>
                </div>
            </section>

            {/* Final CTA */}
            <section className="py-24 bg-charcoal text-bone text-center">
                <div className="container mx-auto px-6">
                    <h2 className="text-3xl md:text-4xl font-serif mb-6 text-bone">Tilbúinn að prófa?</h2>
                    <p className="text-xl text-grey-warm mb-8 max-w-2xl mx-auto">
                        Ókeypis og opið öllum. Stofnaðu aðgang á undir mínútu.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-4 justify-center">
                        <Link
                            to="/signup"
                            className="btn btn-primary bg-amber text-charcoal hover:bg-amber-dark text-lg px-8 py-4 shadow-xl shadow-amber/20"
                        >
                            Stofna ókeypis aðgang
                        </Link>
                        <Link
                            to="/prufa"
                            className="btn btn-ghost border-2 border-white/20 text-bone hover:bg-white/10 text-lg px-8 py-4"
                        >
                            Skoða prufu-útgáfu (Engin skráning)
                        </Link>
                    </div>
                </div>
            </section>
        </MarketingLayout>
    );
}
