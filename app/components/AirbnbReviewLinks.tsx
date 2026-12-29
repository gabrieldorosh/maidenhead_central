import { AIRBNB_LISTINGS } from '../libs/airbnbReviews';

// Where to read what past guests said, on the FAQ and About pages
const AirbnbReviewLinks: React.FC = () => (
    <ul className="flex flex-col gap-1.5">
        {AIRBNB_LISTINGS.map(({ slug, title, url }) => (
            <li key={slug}>
                <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-primary underline">
                    Read {title}&apos;s reviews on Airbnb<span className="sr-only"> (opens in a new tab)</span>
                </a>
            </li>
        ))}
    </ul>
);

export default AirbnbReviewLinks;
