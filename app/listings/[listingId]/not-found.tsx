import EmptyState from "@/app/components/EmptyState";

export default function ListingNotFound() {
    return (
        <EmptyState
            title="Listing not found"
            subtitle="This home may have been removed, or the link is wrong. Our homes are all on the homepage."
        />
    );
}
