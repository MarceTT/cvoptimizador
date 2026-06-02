import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import type { SessionUser } from "@cvoptimizador/types";

// Extend NextAuth session user type
declare module "next-auth" {
  interface User {
    trial_used?: boolean;
  }
}

const AUTH_SECRET =
  process.env.AUTH_SECRET ??
  process.env.NEXTAUTH_SECRET ??
  "dev-secret-key-change-in-production";

/**
 * NextAuth v5 configuration with Prisma adapter
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  secret: AUTH_SECRET,
  providers: [
    // Google OAuth
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      allowDangerousEmailAccountLinking: true, // Allow linking if email matches
    }),
    // Email/Password credentials
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;

        if (!email || !password) {
          return null;
        }

        // Find user by email
        const user = await prisma.user.findUnique({
          where: { email, deleted_at: null },
        });

        if (!user || !user.password) {
          // User doesn't exist or has no password (OAuth user)
          return null;
        }

        // Verify password
        const isValid = await bcrypt.compare(password, user.password);
        if (!isValid) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          trial_used: user.trial_used_at !== null,
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: "/login",
    error: "/login",
    newUser: "/dashboard", // Redirect after first OAuth sign-in
  },
  callbacks: {
    async jwt({ token, user, account }) {
      // Initial sign-in
      if (user?.id) {
        token.id = user.id;
        token.trial_used = (user as { trial_used?: boolean }).trial_used ?? false;
      }
      if (user?.email) {
        token.email = user.email;
      }
      if (user?.name) {
        token.name = user.name;
      }
      // For OAuth, fetch trial status from DB
      if (account?.provider === "google" && token.email) {
        const dbUser = await prisma.user.findUnique({
          where: { email: token.email },
          select: { trial_used_at: true },
        });
        token.trial_used = dbUser?.trial_used_at !== null;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        const sessionUser = session.user as SessionUser;
        sessionUser.id = token.id as string;
        sessionUser.email = token.email as string;
        sessionUser.name = token.name as string | undefined;
        sessionUser.trial_used = (token.trial_used as boolean) ?? false;
      }
      return session;
    },
  },
  events: {
    // When a new user signs up via OAuth, ensure they're in the DB
    async createUser({ user }) {
      console.log("[Auth] New user created:", user.email);
    },
  },
  debug: process.env.NODE_ENV === "development",
});

/**
 * Get the current session on the server
 */
export async function getSession() {
  return auth();
}

/**
 * Check if the current user is authenticated
 */
export async function isAuthenticated(): Promise<boolean> {
  const session = await auth();
  return !!session?.user;
}

/**
 * Get the current user's ID or throw if not authenticated
 */
export async function requireAuth(): Promise<SessionUser> {
  const session = await auth();
  if (!session?.user) {
    throw new Error("Authentication required");
  }
  return session.user as SessionUser;
}

/**
 * Generate a JWT for API authentication
 */
export async function generateApiToken(
  userId: string,
  email: string
): Promise<string> {
  const { encode } = await import("next-auth/jwt");
  const salt = "authjs.session-token";

  return encode({
    token: {
      sub: userId,
      email,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60 * 60, // 1 hour
    },
    secret: AUTH_SECRET,
    salt,
  });
}

/**
 * Hash a password for storage
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

/**
 * Generate a dev-mode token for unauthenticated API access
 */
export async function generateDevToken(): Promise<string> {
  return generateApiToken("dev-anonymous", "anonymous@dev.local");
}
