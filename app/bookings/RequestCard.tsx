import type { SafeBookingRequest } from '../actions/getBookingRequests';
import IconFacts, { stayFacts } from '../components/IconFacts';
import { formatPounds } from '../libs/money';
import { dateRange, formatMoment } from './bookingFormat';

const button = 'press inline-flex min-h-[44px] items-center justify-center rounded-xl px-5 text-sm transition';

// A request waiting for an answer: everything needed to decide, and the buttons
export const RequestCard: React.FC<{ request: SafeBookingRequest; onDecide: (request: SafeBookingRequest, action: 'accept' | 'decline') => void }> = ({ request, onDecide }) => (
    <li id={`stay-${request.id}`} className="py-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0">
                <p className="text-lg font-bold text-ink">{request.guestName}</p>
                <p className="text-sm text-slate-600">{request.listing.title} · received {formatMoment(request.createdAt)}</p>
                <p className="mt-3 font-semibold text-ink">{dateRange(request.startDate, request.endDate)}</p>
                <IconFacts facts={stayFacts(request.nights, request.guestCount)} className="text-sm text-slate-700" />
                <p className="text-sm text-slate-700">
                    {request.extras?.length ? <>{request.extras.map((extra) => extra.name).join(', ')} · </> : null}
                    <span className="font-bold text-ink">{formatPounds(request.totalPrice)}</span>
                </p>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <a href={`mailto:${request.guestEmail}`} className="font-medium text-primary underline underline-offset-2">{request.guestEmail}</a>
                    <a href={`tel:${request.guestPhone.replace(/[^\d+]/g, '')}`} className="font-medium text-primary underline underline-offset-2">{request.guestPhone}</a>
                </p>
                {request.message && (
                    <p className="mt-3 whitespace-pre-line rounded-xl bg-band p-3 text-sm text-slate-700">{request.message}</p>
                )}
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-2 md:w-40 md:grid-cols-1">
                <button type="button" onClick={() => onDecide(request, 'accept')} className={`${button} bg-primary font-bold text-white hover:bg-primary-deep`}>Accept</button>
                <button type="button" onClick={() => onDecide(request, 'decline')} className={`${button} border border-line bg-white font-semibold text-ink hover:bg-band`}>Decline</button>
            </div>
        </div>
    </li>
);
