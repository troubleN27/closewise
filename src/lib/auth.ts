import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { organization } from "better-auth/plugins/organization";
import { APIError } from "better-auth/api";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { toLocale } from "@/i18n/routing";
import { sendInvitationEmail, sendResetPasswordEmail, sendVerificationEmail } from "@/emails";
import {
  authDatabaseOptions,
  organizationSchemaOptions,
  rateLimitStorage,
} from "@/lib/auth-schema-options";
import { CURRENCIES } from "@/lib/validations/workspace";
import { imageSchema } from "@/lib/validations/settings";
import { setupWorkspaceDefaults } from "@/server/workspace-setup";
import { ActionError } from "@/lib/access";
import { assertSeatForInvitation, assertSeatForMember, isMemberReadOnly } from "@/lib/limits";
import { deleteSoloWorkspaces, listSharedOwnedWorkspaces } from "@/server/account-deletion";

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

/** Google profile photos only: other external URLs would let anyone track teammates who load the avatar. */
function isProviderPhotoUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.endsWith(".googleusercontent.com");
  } catch {
    return false;
  }
}

/** Re-throws an app ActionError (e.g. LIMIT_REACHED) as a Better Auth error with the same code. */
async function asAuthError(fn: () => Promise<void>) {
  try {
    await fn();
  } catch (error) {
    if (error instanceof ActionError) throw new APIError("FORBIDDEN", { code: error.code, message: error.code });
    throw error;
  }
}

const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  appName: "Closewise",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  ...authDatabaseOptions,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendResetPasswordEmail({
        to: user.email,
        name: user.name,
        url,
        locale: toLocale((user as { locale?: string }).locale),
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        url,
        locale: toLocale((user as { locale?: string }).locale),
      });
    },
  },
  user: {
    ...authDatabaseOptions.user,
    deleteUser: {
      enabled: true,
      // PRD §6: blocked while the user is the owner of a workspace with other members.
      beforeDelete: async (user) => {
        const shared = await listSharedOwnedWorkspaces(user.id);
        if (shared.length > 0) {
          throw new APIError("BAD_REQUEST", { code: "OWNER_OF_SHARED_WORKSPACE", message: shared.join(", ") });
        }
        await deleteSoloWorkspaces(user.id);
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Sign-up may carry an image too: allow only our data URLs or a Google profile photo URL.
        before: async (data) => {
          const image = (data as { image?: unknown }).image;
          if (image != null && !imageSchema.safeParse(image).success && !isProviderPhotoUrl(image)) {
            throw new APIError("BAD_REQUEST", { code: "IMAGE_INVALID" });
          }
          return { data };
        },
      },
      update: {
        // Profile photos are small data URLs (SPEC: no file storage); reject anything else from clients.
        before: async (data) => {
          const image = (data as { image?: unknown }).image;
          if (image != null && !imageSchema.safeParse(image).success) {
            throw new APIError("BAD_REQUEST", { code: "IMAGE_INVALID" });
          }
          return { data };
        },
      },
    },
  },
  socialProviders: googleEnabled
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        },
      }
    : undefined,
  rateLimit: {
    enabled: true,
    storage: rateLimitStorage,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 3 },
      "/request-password-reset": { window: 300, max: 3 },
      "/send-verification-email": { window: 300, max: 3 },
      "/organization/invite-member": { window: 60, max: 10 },
    },
  },
  plugins: [
    organization({
      creatorRole: "owner",
      invitationExpiresIn: 60 * 60 * 24 * 7,
      cancelPendingInvitationsOnReInvite: true,
      requireEmailVerificationOnInvitation: true,
      schema: organizationSchemaOptions,
      organizationHooks: {
        beforeCreateOrganization: async ({ organization }) => {
          const currency = (organization as { currency?: string }).currency;
          if (currency && !(CURRENCIES as readonly string[]).includes(currency)) {
            throw new Error("Unsupported currency");
          }
        },
        // Workspace settings change only through the validated `updateWorkspace` Server Action
        // (fixed slug, checked logo and currency), so Better Auth's own update endpoint is closed.
        beforeUpdateOrganization: async () => {
          throw new APIError("FORBIDDEN", { code: "FORBIDDEN" });
        },
        // A workspace has exactly one owner (PRD §2): the role is never granted later.
        // Seats (SPEC §7.3) are checked here, so both the settings form and onboarding are covered.
        beforeCreateInvitation: async ({ invitation }) => {
          if (invitation.role === "owner") throw new APIError("FORBIDDEN", { code: "ROLE_NOT_ALLOWED" });
          if (await isMemberReadOnly(invitation.organizationId, invitation.inviterId)) {
            throw new APIError("FORBIDDEN", { code: "READ_ONLY" });
          }
          await asAuthError(() => assertSeatForInvitation(invitation.organizationId, invitation.email));
        },
        beforeAcceptInvitation: async ({ invitation }) => {
          await asAuthError(() => assertSeatForMember(invitation.organizationId));
        },
        beforeUpdateMemberRole: async ({ newRole }) => {
          if (newRole.split(",").includes("owner")) throw new APIError("FORBIDDEN", { code: "ROLE_NOT_ALLOWED" });
        },
        afterCreateOrganization: async ({ organization, user }) => {
          await setupWorkspaceDefaults({
            organizationId: organization.id,
            userId: user.id,
            locale: toLocale((user as { locale?: string }).locale),
          });
        },
      },
      sendInvitationEmail: async ({ id, email, inviter, organization }) => {
        // Invitees get the email in the inviter's language (PRD §11).
        const locale = toLocale((inviter.user as { locale?: string }).locale);
        await sendInvitationEmail({
          to: email,
          inviterName: inviter.user.name,
          workspaceName: organization.name,
          url: `${appUrl}/${locale}/accept-invitation/${id}`,
          locale,
        });
      },
    }),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
export const isGoogleEnabled = googleEnabled;
