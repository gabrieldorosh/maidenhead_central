import { DefaultSession } from "next-auth"

declare module "next-auth" {
    interface Session {
        user: {
            id: string;
        } & DefaultSession["user"]
        signedInAt?: number; // ms
    }
}

declare module "next-auth/jwt" {
    interface JWT {
        id: string;
        signedInAt?: number;
    }
}
