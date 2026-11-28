import type { Feedback } from '@/types/models';
import { Quote, Star } from 'lucide-react';

interface TestimonialsProps {
    reviews?: Feedback[];
}

/**
 * Featured user reviews (the public `featured_feedback` copies chosen in the admin).
 * Renders nothing until there is at least one review, so the landing page never shows
 * an empty section. It sits below the hero, so reviews arriving after the first paint
 * only move content that is still off screen.
 */
export default function Testimonials({ reviews = [] }: TestimonialsProps) {
    const shown = reviews.filter(r => r.comment?.trim()).slice(0, 3);
    if (shown.length === 0) return null;

    return (
        <section aria-labelledby="testimonials-heading" className="py-20 md:py-24 bg-charcoal text-bone relative overflow-hidden">
            <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none" aria-hidden="true">
                <Quote size={200} color="white" />
            </div>

            <div className="container mx-auto px-6 relative z-10">
                <div className="text-center mb-12">
                    <h2 id="testimonials-heading" className="text-3xl md:text-5xl font-serif mb-4">Það sem notendur segja</h2>
                    <p className="text-lg md:text-xl text-stone-300 max-w-2xl mx-auto mb-0">
                        Við hlustum á okkar notendur til að gera kerfið betra.
                    </p>
                </div>

                <ul className={`grid gap-6 max-w-5xl mx-auto ${shown.length === 1 ? 'max-w-2xl' : shown.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
                    {shown.map(review => {
                        const rating = Math.max(0, Math.min(5, Math.round(review.rating || 0)));
                        return (
                            <li key={review.id} className="flex flex-col bg-white/5 border border-white/10 rounded-md p-6">
                                {rating > 0 && (
                                    <div className="flex gap-1 mb-4" role="img" aria-label={`${rating} af 5 stjörnum`}>
                                        {Array.from({ length: 5 }, (_, i) => (
                                            <Star
                                                key={i}
                                                size={16}
                                                aria-hidden="true"
                                                className={i < rating ? 'fill-amber text-amber' : 'text-stone-600'}
                                            />
                                        ))}
                                    </div>
                                )}
                                <blockquote className="flex-1 font-serif text-lg leading-relaxed text-bone">
                                    „{review.comment.trim()}“
                                </blockquote>
                                {review.userName && (
                                    <p className="mt-4 mb-0 text-sm text-stone-400">— {review.userName}</p>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>
        </section>
    );
}
