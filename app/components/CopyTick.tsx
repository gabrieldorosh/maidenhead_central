import { LuCheck, LuCopy } from 'react-icons/lu';

const swap = 'transition duration-200 motion-reduce:transition-none';
const swapOut = 'scale-75 opacity-0 blur-[4px]';

// The copy icon, which blurs into a tick once something is copied, so it
// reads as one icon changing (see useCopied)
const CopyTick: React.FC<{ copied: boolean }> = ({ copied }) => (
    <span className="relative inline-flex shrink-0">
        <LuCopy aria-hidden="true" className={`${swap} ${copied ? swapOut : ''}`} />
        <LuCheck aria-hidden="true" className={`${swap} absolute inset-0 ${copied ? '' : swapOut}`} />
        <span aria-live="polite" className="sr-only">{copied ? 'Copied' : ''}</span>
    </span>
);

export default CopyTick;
