import { cache } from "react";
import { getServerSession } from "next-auth/next";

import { authOptions } from "@/pages/api/auth/[...nextauth]";
import prisma from "@/app/libs/prismadb";
import { isAdminUser, isCleanerUser } from "@/app/libs/admin";
import { isLoginStillValid } from "@/app/libs/hostSecurity";

// The layout and the page both ask: cached so one visit looks the user up once
const getCurrentUser = cache(async () => {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return null;

    const currentUser = await prisma.user.findUnique({ where: { email: session.user.email } });

    // Accounts must have a verified email. This also signs out anyone
    // who was signed in before verification was required: signing in
    // again verifies them (Google) or emails them a link.
    if (!currentUser?.emailVerified) return null;

    // Logged in too long ago for a host, or before a password change
    if (!isLoginStillValid(currentUser, session.signedInAt)) return null;

    // Never send the password hash, security details or pay to the browser
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { hashedPassword: _hashedPassword, passwordChangedAt: _passwordChangedAt, knownDevices: _knownDevices, cleanerPay: _cleanerPay, ...user } = currentUser;

    return {
        ...user,
        // As text, so the page's server and browser copies match
        createdAt: currentUser.createdAt.toISOString(),
        updatedAt: currentUser.updatedAt.toISOString(),
        emailVerified: currentUser.emailVerified.toISOString(),
        isAdmin: isAdminUser(currentUser),
        isCleaner: isCleanerUser(currentUser),
    };
});

export default getCurrentUser;
