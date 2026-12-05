import { Link } from 'react-router-dom';
import { Home, LogOut, ShoppingBasket } from 'lucide-react';

interface StayActionsBarProps {
    isCheckedIn: boolean;
    onStayButtonClick: () => void;
}

/** Daily actions independent of booking availability. */
export default function StayActionsBar({ isCheckedIn, onStayButtonClick }: StayActionsBarProps) {
    return (
        <div className="cabin-dashboard__quick">
            <button
                type="button"
                onClick={onStayButtonClick}
                className="cabin-link"
                data-checked-in={isCheckedIn}
            >
                {isCheckedIn ? <LogOut size={17} aria-hidden="true" /> : <Home size={17} aria-hidden="true" />}
                {isCheckedIn ? 'Skrá brottför' : 'Skrá komu'}
            </button>
            <Link className="cabin-link" to="/settings?tab=shopping">
                <ShoppingBasket size={17} aria-hidden="true" /> Innkaupalistinn
            </Link>
        </div>
    );
}
