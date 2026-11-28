import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Testimonials from './Testimonials';
import type { Feedback } from '@/types/models';

const review = (id: string, comment: string, rating = 5): Feedback => ({
    id, userId: '', userName: 'Anna', rating, comment, canContact: false, userAgent: '', createdAt: new Date(),
});

describe('Testimonials', () => {
    it('renders nothing without reviews', () => {
        const { container } = render(<Testimonials reviews={[]} />);
        expect(container).toBeEmptyDOMElement();
    });

    it('ignores reviews with an empty comment', () => {
        const { container } = render(<Testimonials reviews={[review('a', '   ')]} />);
        expect(container).toBeEmptyDOMElement();
    });

    it('shows at most three reviews with their rating and first name', () => {
        render(<Testimonials reviews={['1', '2', '3', '4'].map(id => review(id, `Umsögn ${id}`, 4))} />);
        expect(screen.getByRole('heading', { name: 'Það sem notendur segja' })).toBeInTheDocument();
        expect(screen.getAllByRole('listitem')).toHaveLength(3);
        expect(screen.queryByText(/Umsögn 4/)).not.toBeInTheDocument();
        expect(screen.getAllByRole('img', { name: '4 af 5 stjörnum' })).toHaveLength(3);
        expect(screen.getAllByText('— Anna')).toHaveLength(3);
    });
});
