interface ChangeProps {
    change: number | null | undefined; // 0.25 for a quarter more; nothing shows without one
    points?: boolean; // for percentages: 0.02 is 2 points up, not 2% more
    plain?: boolean; // neither good nor bad, so no green or red, and whole points only
}

// An arrow and how much a figure has moved
const Change: React.FC<ChangeProps> = ({ change, points, plain }) => {
    if (change == null) return null;
    const amount = points && !plain ? Math.round(change * 1000) / 10 : Math.round(change * 100);
    const colour = plain || amount === 0 ? 'text-slate-600' : amount > 0 ? 'text-emerald-700' : 'text-rose-700';
    return (
        <span className={`whitespace-nowrap text-sm font-semibold ${colour}`}>
            <span className="sr-only">{amount > 0 ? 'up' : amount < 0 ? 'down' : 'changed'} </span>
            <span aria-hidden="true">{amount > 0 ? '↑' : amount < 0 ? '↓' : ''}</span>{Math.abs(amount)}{points ? ' pts' : '%'}
        </span>
    );
};

export default Change;
