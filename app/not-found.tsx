import EmptyState from "./components/EmptyState";

export const metadata = { title: "Page not found" };

export default function NotFound() {
    return (
        <EmptyState
            title="We can't find that page"
            subtitle="The link may be old or mistyped. Our homes are all on the homepage."
        />
    );
}
