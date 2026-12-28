import { IoStar } from 'react-icons/io5';

const Stars: React.FC<{ rating: number; size?: number }> = ({ rating, size = 16 }) => (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="inline-flex gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
            <IoStar key={n} size={size} aria-hidden="true" className={n <= rating ? 'text-gold' : 'text-slate-300'} />
        ))}
    </span>
);

export default Stars;
