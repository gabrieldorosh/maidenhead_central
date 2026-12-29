import { PrismaAdapter } from "@next-auth/prisma-adapter"
import NextAuth, { AuthOptions } from "next-auth"
import GoogleProvider from "next-auth/providers/google"
import CredentialsProvider from "next-auth/providers/credentials"
import bcrypt from "bcrypt"

import prisma from "../../../app/libs/prismadb"
import {
    EMAIL_NOT_VERIFIED_ERROR,
    VERIFICATION_EMAIL_FAILED_ERROR,
    isOAuthEmailVerified,
    sendVerificationEmail,
} from "../../../app/libs/emailVerification"
import { WRONG_LOGIN_ERROR } from "../../../app/libs/emailVerificationMessages"
import { allowLoginAttempt, clearLoginAttempts, clientIp, TOO_MANY_ATTEMPTS_ERROR } from "../../../app/libs/loginLimit"
import { checkLoginCode, needsLoginCode } from "../../../app/libs/loginCode"
import { noticeNewDevice } from "../../../app/libs/hostSecurity"

// Checked when there's no such account, so the answer takes as long either way
const UNKNOWN_ACCOUNT_HASH = bcrypt.hashSync("no such account", 12)

export const authOptions: AuthOptions = {
    adapter: PrismaAdapter(prisma),
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_ID as string,
            clientSecret: process.env.GOOGLE_SECRET as string,
        }),
        CredentialsProvider({
            name: "Credentials",
            credentials: {
                email: { label: "Email", type: "text" },
                password: { label: "Password", type: "password" },
                code: { label: "Login code", type: "text" }, // hosts only, once we've emailed it
            },
            async authorize(credentials, req) {
                if (!credentials?.email || !credentials?.password) {
                    throw new Error("Missing credentials")
                }

                // Exact match first; otherwise ignore case, but only when exactly
                // one account matches (older accounts may have mixed-case emails)
                const email = credentials.email.trim()
                if (!(await allowLoginAttempt(email, clientIp(req.headers)))) {
                    throw new Error(TOO_MANY_ATTEMPTS_ERROR)
                }
                let user = await prisma.user.findUnique({ where: { email } })
                if (!user) {
                    const matches = await prisma.user.findMany({
                        where: { email: { equals: email, mode: 'insensitive' } },
                        take: 2,
                    })
                    user = matches.length === 1 ? matches[0] : null
                }

                // Check if the user exists
                if (!user || !user?.hashedPassword) {
                    await bcrypt.compare(credentials.password, UNKNOWN_ACCOUNT_HASH)
                    throw new Error(WRONG_LOGIN_ERROR)
                }

                // Check if the password is correct
                const isCorrectPassword = await bcrypt.compare(
                    credentials.password,
                    user.hashedPassword
                )

                // If the password is incorrect
                if (!isCorrectPassword) {
                    throw new Error(WRONG_LOGIN_ERROR)
                }

                // Email-and-password accounts must confirm their email before
                // signing in, including accounts made before this was required.
                // Only reached with the right password, so this can't be used
                // to spam someone else's inbox.
                if (!user.emailVerified) {
                    const result = user.email
                        ? await sendVerificationEmail({ id: user.id, email: user.email, name: user.name })
                        : { sent: false as const, reason: 'email-failed' as const }
                    // "cooldown" means a link went out in the last minute
                    if (!result.sent && result.reason === 'email-failed') {
                        throw new Error(VERIFICATION_EMAIL_FAILED_ERROR)
                    }
                    throw new Error(EMAIL_NOT_VERIFIED_ERROR)
                }

                if (needsLoginCode(user)) await checkLoginCode(user, credentials.code)

                // Only now, so guesses at the code count towards the limit too
                await clearLoginAttempts(email)

                const userAgent = req.headers?.["user-agent"]
                await noticeNewDevice(user, typeof userAgent === "string" ? userAgent : "")

                return user;
            }
        })
    ],
    pages: {
        signIn: "/"
    },
    callbacks: {
        // Google sign-ins are only allowed with an email the
        // provider has verified, so nobody can claim an address they don't own
        async signIn({ user, account, profile }) {
            if (!account || account.provider === "credentials") return true
            return isOAuthEmailVerified(account.provider, user.email, profile, account.access_token)
        },
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id;
                // When they logged in; unlike iat, this never moves on by itself
                token.signedInAt = Date.now();
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.id = token.id as string;
                session.signedInAt = token.signedInAt;
            }
            return session;
        }
    },
    events: {
        // Record the provider-verified email, so admin and cleaner access
        // (which need a verified email) work for Google accounts
        async signIn({ user, account }) {
            if (!account || account.provider === "credentials" || !user.id) return
            if ((user as { emailVerified?: Date | null }).emailVerified) return
            await prisma.user.update({
                where: { id: user.id },
                data: { emailVerified: new Date() },
            })
        },
    },
    debug: process.env.NODE_ENV === "development",
    session: {
        strategy: "jwt",
    },
    secret: process.env.NEXTAUTH_SECRET,
} 

export default NextAuth(authOptions)