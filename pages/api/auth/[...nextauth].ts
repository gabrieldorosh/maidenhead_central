import { PrismaAdapter } from "@next-auth/prisma-adapter"
import NextAuth, { AuthOptions } from "next-auth"
import GitHubProvider from "next-auth/providers/github"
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

export const authOptions: AuthOptions = {
    adapter: PrismaAdapter(prisma),
    providers: [
        GitHubProvider({
            clientId: process.env.GITHUB_ID as string,
            clientSecret: process.env.GITHUB_SECRET as string,
        }),
        GoogleProvider({
            clientId: process.env.GOOGLE_ID as string,
            clientSecret: process.env.GOOGLE_SECRET as string,
        }),
        CredentialsProvider({
            name: "Credentials",
            credentials: {
                email: { label: "Email", type: "text" },
                password: { label: "Password", type: "password" }
            },
            async authorize(credentials) {
                if (!credentials?.email || !credentials?.password) {
                    throw new Error("Missing credentials")
                }

                // Exact match first; otherwise ignore case, but only when exactly
                // one account matches (older accounts may have mixed-case emails)
                const email = credentials.email.trim()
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
                    throw new Error("Invalid credentials")  
                }

                // Check if the password is correct
                const isCorrectPassword = await bcrypt.compare(
                    credentials.password,
                    user.hashedPassword
                )

                // If the password is incorrect
                if (!isCorrectPassword) {
                    throw new Error("Invalid credentials")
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

                return user;
            }
        })
    ],
    pages: {
        signIn: "/"
    },
    callbacks: {
        // Google and GitHub sign-ins are only allowed with an email the
        // provider has verified, so nobody can claim an address they don't own
        async signIn({ user, account, profile }) {
            if (!account || account.provider === "credentials") return true
            return isOAuthEmailVerified(account.provider, user.email, profile, account.access_token)
        },
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id;
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.id = token.id as string;
            }
            return session;
        }
    },
    events: {
        // Record the provider-verified email, so admin and cleaner access
        // (which need a verified email) work for Google and GitHub accounts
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