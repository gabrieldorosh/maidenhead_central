import { PrismaAdapter } from "@next-auth/prisma-adapter"
import NextAuth, { AuthOptions } from "next-auth"
import GitHubProvider from "next-auth/providers/github"
import GoogleProvider from "next-auth/providers/google"
import CredentialsProvider from "next-auth/providers/credentials"
import bcrypt from "bcrypt"

import prisma from "../../../app/libs/prismadb"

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

                return user;
            }
        })
    ],
    pages: {
        signIn: "/"
    },
    callbacks: {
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
    debug: process.env.NODE_ENV === "development",
    session: {
        strategy: "jwt",
    },
    secret: process.env.NEXTAUTH_SECRET,
} 

export default NextAuth(authOptions)