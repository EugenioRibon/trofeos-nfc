"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { authClient } from "@/lib/auth/client";

export function SignOutButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <Button
      size="sm"
      variant="ghost"
      onClick={async () => {
        await authClient.signOut();
        router.push("/acceso");
        router.refresh();
      }}
    >
      {label}
    </Button>
  );
}
