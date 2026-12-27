// A tick in a circle that draws itself once (styles: .drawn-tick in globals.css)
const DrawnTick: React.FC<{ className?: string }> = ({ className = '' }) => (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" className={`drawn-tick ${className}`}>
        <path d="M12 2a10 10 0 0 1 0 20a10 10 0 0 1 0-20" />
        <path d="m9 12 2 2 4-4" />
    </svg>
);

export default DrawnTick;
