'use client';

interface ContainerProps {
    children: React.ReactNode;
}

const Container: React.FC<ContainerProps> = ({
    children
}) => {
    return (
        <div
            className="
                mx-auto
                max-w-[1440px]
                w-full
                px-4
                sm:px-6
                lg:px-10
            "
        >
            {children}
        </div>
    );
}

export default Container;