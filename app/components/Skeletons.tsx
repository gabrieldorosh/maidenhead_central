import Container from "./Container";

// Grey placeholders shown while a page's data loads, shaped like the real thing
const Block = ({ className = '' }: { className?: string }) => (
    <div aria-hidden="true" className={`animate-pulse rounded-lg bg-slate-200/70 ${className}`} />
);

const Status = ({ label }: { label: string }) => <span role="status" className="sr-only">{label}</span>;

export const ListingCardSkeleton = () => (
    <div aria-hidden="true" className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white">
        <Block className="aspect-[4/3] w-full rounded-none" />
        <div className="flex flex-col gap-2 p-5">
            <Block className="h-6 w-2/3" />
            <Block className="h-4 w-1/2" />
            <Block className="h-4 w-1/3" />
            <Block className="mt-2 h-6 w-1/3" />
        </div>
    </div>
);

export const HomeSkeleton = () => (
    <>
        <Status label="Loading homes" />
        <section className="py-10 md:py-16">
            <Container>
                <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
                    <div className="flex flex-col gap-4">
                        <Block className="h-12 w-4/5" />
                        <Block className="h-12 w-3/5" />
                        <Block className="mt-2 h-5 w-full max-w-md" />
                        <Block className="h-5 w-2/3 max-w-sm" />
                        <Block className="mt-4 h-[72px] w-full max-w-xl rounded-2xl" />
                    </div>
                    <Block className="aspect-[5/4] w-full rounded-3xl" />
                </div>
            </Container>
        </section>
        <section className="bg-band py-12 md:py-16">
            <Container>
                <Block className="h-9 w-48" />
                <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                    {[0, 1, 2].map((i) => <ListingCardSkeleton key={i} />)}
                </div>
            </Container>
        </section>
    </>
);

export const ListingPageSkeleton = () => (
    <Container>
        <Status label="Loading home" />
        <section className="py-6 md:py-10">
            <Block className="h-10 w-3/4 max-w-xl" />
            <Block className="mt-2 h-5 w-40" />
            {/* Photos: one strip on phones, cover plus four on bigger screens */}
            <Block className="-mx-4 mt-5 aspect-[4/3] rounded-none sm:-mx-6 md:hidden" />
            <div className="mt-5 hidden h-[460px] grid-cols-4 grid-rows-2 gap-2 overflow-hidden rounded-3xl md:grid">
                <Block className="col-span-2 row-span-2 rounded-none" />
                {[0, 1, 2, 3].map((i) => <Block key={i} className="rounded-none" />)}
            </div>
            <div className="mt-10 grid grid-cols-1 gap-10 md:grid-cols-7">
                <div className="flex flex-col gap-4 md:col-span-4">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[0, 1, 2, 3].map((i) => <Block key={i} className="h-[88px] rounded-2xl" />)}
                    </div>
                    <Block className="mt-4 h-7 w-48" />
                    <Block className="h-4 w-full" />
                    <Block className="h-4 w-full" />
                    <Block className="h-4 w-2/3" />
                </div>
                <Block className="order-first h-[360px] rounded-2xl md:order-last md:col-span-3" />
            </div>
        </section>
    </Container>
);

export const CardGridSkeleton = ({ count = 3 }: { count?: number }) => (
    <Container>
        <Status label="Loading" />
        <section className="py-8 md:py-12">
            <Block className="h-9 w-56" />
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: count }, (_, i) => <ListingCardSkeleton key={i} />)}
            </div>
        </section>
    </Container>
);
