"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

/**
 * «Create account» from guest access: the guest session ends first, because the sign-up page
 * sends signed-in visitors back to the app. The guest workspace is not carried over (PRD §2).
 */
export function GuestSignUpButton({ label }: { label: string }) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function goToSignUp() {
    setPending(true);
    await authClient.signOut();
    router.push(`/${locale}/sign-up`);
    router.refresh();
  }

  return (
    <Button size="sm" onClick={goToSignUp} disabled={pending}>
      {label}
    </Button>
  );
}
