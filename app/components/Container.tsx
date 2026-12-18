'use client';

import { createContext, useContext } from "react";

interface ContainerProps {
    children: React.ReactNode;
}

// Pages inside the account area already sit in the frame's own container
export const InsideFrame = createContext(false);

const Container: React.FC<ContainerProps> = ({
    children
}) => {
    const framed = useContext(InsideFrame);
    if (framed) {
        return <div className="w-full">{children}</div>;
    }
    return (
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-10">
            {children}
        </div>
    );
}

export default Container;
