'use client';

import React, { useEffect } from "react";
import EmptyState from "./components/EmptyState";

interface ErrorStateProps {
    error: Error
}

const ErrorState: React.FC<ErrorStateProps> = ({
    error
}) => {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <EmptyState
            title="Something went wrong"
            subtitle="Sorry, this page didn't load. Try again in a moment, or go back to the homepage. Nothing you sent has been lost."
        />
    )
};

export default ErrorState;
