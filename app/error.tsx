'use client';

import React, { useEffect } from "react";
import EmptyState from "./components/EmptyState";
import { reportErrorPage } from "./libs/reportFromBrowser";

interface ErrorStateProps {
    error: Error
}

const ErrorState: React.FC<ErrorStateProps> = ({
    error
}) => {
    useEffect(() => {
        reportErrorPage(error);
    }, [error]);

    return (
        <EmptyState
            title="Something went wrong"
            subtitle="Sorry, this page didn't load. Try again in a moment."
        />
    )
};

export default ErrorState;
