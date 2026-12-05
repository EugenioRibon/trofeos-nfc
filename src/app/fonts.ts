import { Fraunces, Inter } from "next/font/google";

// Tipografías autoalojadas (next/font las descarga al compilar; sin peticiones
// a terceros en tiempo de ejecución).
export const fontDisplay = Fraunces({
  subsets: ["latin"],
  axes: ["opsz", "SOFT"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-display",
});

export const fontText = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-text",
});
