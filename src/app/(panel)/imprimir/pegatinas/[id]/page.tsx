import { notFound } from "next/navigation";
import { requireSessionInfo } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";
import { qrSvg, stickerUrl } from "@/lib/qr";
import { NotFoundError } from "@/server/errors";
import { getBatchForPrint } from "@/server/stickers";
import { PrintButton } from "./PrintButton";
import styles from "./page.module.css";

export const metadata = { title: t.sticker.sheet, robots: { index: false } };

/**
 * Hoja imprimible: una tarjeta por pegatina con QR, código y premio, para
 * pegar junto a cada pegatina y no confundirlas el día de la gala. Vive fuera
 * de /panel para imprimirse sin la barra del panel; exige sesión igualmente.
 */
export default async function SheetPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ solo?: string }>;
}) {
  const { id } = await params;
  const { solo } = await searchParams;
  const { scope } = await requireSessionInfo(`/imprimir/pegatinas/${id}`);
  const batch = await getBatchForPrint(scope, id).catch((err) => {
    if (err instanceof NotFoundError) notFound();
    throw err;
  });
  const appUrl = getEnv().APP_URL;
  const stickers = batch.stickers.filter((s) =>
    solo === "asignadas" ? s.status === "ASSIGNED" : s.status !== "DISABLED",
  );
  const cards = await Promise.all(
    stickers.map(async (s) => ({ ...s, svg: await qrSvg(stickerUrl(appUrl, s.code, "qr")) })),
  );
  const labels = t.sticker;

  return (
    <main className={styles.sheet}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>
            {labels.sheetTitle(batch.label ?? labels.batchUnlabeled)}
          </h1>
          <p className={styles.hint}>{labels.sheetHint}</p>
        </div>
        <PrintButton label={labels.print} />
      </header>
      <ul className={styles.grid}>
        {cards.map((s) => (
          <li key={s.id} className={styles.card}>
            <div className={styles.qr} dangerouslySetInnerHTML={{ __html: s.svg }} />
            <div className={styles.text}>
              <code className={styles.code}>{s.code}</code>
              {s.award ? (
                <>
                  <p className={styles.award}>{s.award.title}</p>
                  <p className={styles.recipient}>{s.award.recipientName}</p>
                  <p className={styles.event}>
                    {s.award.event.name}
                    {s.award.event.edition ? ` · ${s.award.event.edition}` : ""}
                  </p>
                </>
              ) : (
                <p className={styles.unassigned}>{labels.sheetUnassigned}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
