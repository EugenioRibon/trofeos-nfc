import type { Metadata } from "next";
import { Unavailable } from "@/components/award/Unavailable";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: t.public.unavailable.title,
  robots: { index: false, follow: false },
};

export default function UnavailablePage() {
  return <Unavailable />;
}
