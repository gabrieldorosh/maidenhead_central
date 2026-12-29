import { cache } from "react";
import { getServerSession } from "next-auth/next";

import { authOptions } from "@/pages/api/auth/[...nextauth]";
import prisma from "@/app/libs/prismadb";
import { isAdminUser, isCleanerUser } from "@/app/libs/admin";
import { isLoginStillValid } from "@/app/libs/hostSecurity";

export async function getSession() {
    return await getServerSession(authOptions);
}

// The layout and the page both ask: cached so one visit looks the user up once
const getCurrentUser = cache(async () => {
    try {
        const session = await getSession();

        // Check if session is correct
        if (!session?.user?.email) {
            return null; // Return null if session doesn't exist
        }

        // Get user from database
        const currentUser = await prisma.user.findUnique({
            where: {
                email: session.user.email as string,
            }
        })

        // Check if user exists
        if (!currentUser) {
            return null; // Return null if user doesn't exist
        }

        // Accounts must have a verified email. This also signs out anyone
        // who was signed in before verification was required: signing in
        // again verifies them (Google) or emails them a link.
        if (!currentUser.emailVerified) {
            return null;
        }

        // Logged in too long ago for a host, or before a password change
        if (!isLoginStillValid(currentUser, session.signedInAt)) {
            return null;
        }

        // Never send the password hash, security details or pay to the browser
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { hashedPassword: _hashedPassword, passwordChangedAt: _passwordChangedAt, knownDevices: _knownDevices, cleanerPay: _cleanerPay, ...user } = currentUser;

        return {
            ...user, // Return user data like this to avoid hydration errors
            createdAt: currentUser.createdAt.toISOString(),
            updatedAt: currentUser.updatedAt.toISOString(),
            emailVerified: currentUser.emailVerified?.toISOString() || null,
            isAdmin: isAdminUser(currentUser),
            isCleaner: isCleanerUser(currentUser),
        }
    } catch (error: unknown) {
        if (error instanceof Error) {
            throw new Error(error.message);
        }
        throw new Error('An unknown error occurred');
    }
});

export default getCurrentUser;
