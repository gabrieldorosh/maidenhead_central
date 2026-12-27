const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

// An amount like £393.67 whose digits roll to their new value when it changes
// (styles: .rolling in globals.css). Screen readers get the plain amount.
const RollingAmount: React.FC<{ value: string }> = ({ value }) => (
    <span className="rolling">
        <span className="sr-only">{value}</span>
        <span aria-hidden="true" className="rolling-row">
            {/* Counted from the right, so pence stay pence when a digit is added */}
            {Array.from(value).map((char, i) => (
                <span key={`${value.length - i}${DIGITS.includes(char) ? '' : char}`} className="rolling-cell">
                    {DIGITS.includes(char) ? (
                        <span className="rolling-digits" style={{ transform: `translateY(-${Number(char) * 10}%)` }}>
                            {DIGITS.map((digit) => <span key={digit} data-digit={digit} />)}
                        </span>
                    ) : char}
                </span>
            ))}
        </span>
    </span>
);

export default RollingAmount;
