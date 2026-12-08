import { createAuthClient } from "better-auth/react";
import { anonymousClient, inferAdditionalFields, organizationClient } from "better-auth/client/plugins";
import type { auth } from "@/lib/auth";

export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>(), organizationClient(), anonymousClient()],
});
