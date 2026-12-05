import { t } from "@/lib/i18n";

export default function HomePage() {
  return (
    <main style={{ padding: "4rem 1.5rem", fontFamily: "system-ui, sans-serif" }}>
      <h1>{t.app.name}</h1>
      <p>{t.app.tagline}</p>
    </main>
  );
}
