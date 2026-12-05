import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";
import { fontDisplay, fontText } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(getEnv().APP_URL),
  title: { default: t.app.name, template: `%s · ${t.app.name}` },
  description: t.app.tagline,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${fontDisplay.variable} ${fontText.variable}`}>
      <body>{children}</body>
    </html>
  );
}
