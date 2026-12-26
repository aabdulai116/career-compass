import NextAuth, { type NextAuthConfig } from "next-auth";
import type { Provider } from "next-auth/providers";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import Nodemailer from "next-auth/providers/nodemailer";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { getDb, schema } from "@/db";
import { sendMagicLink } from "@/server/magic-link";

/**
 * Sign-in with Google, Microsoft, or a link sent to an email address.
 *
 * No passwords, by choice. A student project that stores password hashes is a
 * student project that will one day leak them; delegating to two identity
 * providers every university already issues removes the whole category. It
 * also means no reset-email flow to build.
 *
 * Each provider is only registered when its credentials are present, so the
 * app builds and runs with none of them set - it simply has no sign-in button.
 */

/**
 * An env var that is present but empty is not a value.
 *
 * `process.env.X ?? undefined` only catches null and undefined, so a blank
 * `X=` in .env or in a hosting dashboard arrives as "" and is passed straight
 * through. Auth.js then takes that empty string as the issuer rather than
 * falling back to its default, and OpenID discovery fails with an error that
 * says nothing about the real cause. .env.example ships these keys blank, so
 * this is the normal case, not an edge one.
 */
const env = (name: string): string | undefined => {
  const value = process.env[name];
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
};

const providers = (): Provider[] => {
  const list: Provider[] = [];

  const googleId = env("AUTH_GOOGLE_ID");
  const googleSecret = env("AUTH_GOOGLE_SECRET");
  if (googleId && googleSecret) {
    list.push(Google({ clientId: googleId, clientSecret: googleSecret }));
  }

  const microsoftId = env("AUTH_MICROSOFT_ENTRA_ID_ID");
  const microsoftSecret = env("AUTH_MICROSOFT_ENTRA_ID_SECRET");
  if (microsoftId && microsoftSecret) {
    list.push(
      MicrosoftEntraID({
        clientId: microsoftId,
        clientSecret: microsoftSecret,
        // "common" lets both personal Outlook accounts and university
        // Microsoft accounts in. A tenant-specific id would lock it to one
        // university, which is the opposite of the point.
        // Omitted, Auth.js defaults to the /common/ endpoint, which is what
        // lets both university accounts and personal Outlook addresses in.
        // Only set this to pin the app to a single university's tenant.
        issuer: env("AUTH_MICROSOFT_ENTRA_ID_ISSUER"),
      }),
    );
  }

  /**
   * A one-time link, for anyone whose email is not a Google or Microsoft
   * account. It stores no password either: the proof is that the person can
   * read the inbox they claimed.
   *
   * SMTP rather than a mail API, so it works with an ordinary mailbox and no
   * domain of its own. Gmail wants an app password here, not the account
   * password - see docs/SETUP.md.
   *
   * It needs the database: the adapter is where the one-time token lives, so
   * without one there is nothing to check the link against.
   */
  const mailHost = env("AUTH_EMAIL_HOST");
  const mailUser = env("AUTH_EMAIL_USER");
  const mailPassword = env("AUTH_EMAIL_PASSWORD");
  if (mailUser && mailPassword && getDb() !== null) {
    list.push(
      Nodemailer({
        server: {
          host: mailHost ?? "smtp.gmail.com",
          port: Number(env("AUTH_EMAIL_PORT") ?? 465),
          secure: (env("AUTH_EMAIL_PORT") ?? "465") === "465",
          auth: { user: mailUser, pass: mailPassword },
        },
        from: env("AUTH_EMAIL_FROM") ?? mailUser,
        sendVerificationRequest: sendMagicLink,
      }),
    );
  }

  return list;
};

export const authProviderNames = (): string[] =>
  providers().map((provider) =>
    typeof provider === "function" ? "unknown" : provider.id,
  );

export const authConfigured = (): boolean => providers().length > 0;

const db = getDb();

export const authConfig: NextAuthConfig = {
  // Without a database Auth.js has nowhere to put a user, so the adapter is
  // only attached when one exists.
  adapter:
    db === null
      ? undefined
      : DrizzleAdapter(db, {
          usersTable: schema.users,
          accountsTable: schema.accounts,
          sessionsTable: schema.sessions,
          verificationTokensTable: schema.verificationTokens,
        }),
  providers: providers(),
  session: { strategy: db === null ? "jwt" : "database" },
  pages: { signIn: "/account" },
  callbacks: {
    session({ session, user }) {
      // The user id is what every row is keyed by, so it has to reach the
      // client session rather than only the email.
      if (user?.id) session.user.id = user.id;
      return session;
    },
  },
  trustHost: true,
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
