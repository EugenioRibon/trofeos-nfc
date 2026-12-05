import Link from "next/link";
import { notFound } from "next/navigation";
import { AwardPage } from "@/components/award/AwardPage";
import { requireSessionInfo } from "@/lib/auth/session";
import { t } from "@/lib/i18n";
import { PANEL_MEDIA_BASE } from "@/lib/media/variants";
import { NotFoundError } from "@/server/errors";
import { getAwardPreview } from "@/server/public";
import styles from "./page.module.css";

export const metadata = { title: t.awardPanel.preview, robots: { index: false } };

export default async function AwardPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { scope } = await requireSessionInfo(`/panel/premios/${id}/vista-previa`);
  const award = await getAwardPreview(scope, id).catch((err) => {
    if (err instanceof NotFoundError) notFound();
    throw err;
  });
  return (
    <>
      <div className={styles.banner}>
        <span>{t.awardPanel.previewNote}</span>
        <Link href={`/panel/premios/${award.id}`} className={styles.bannerLink}>
          ← {t.common.back}
        </Link>
      </div>
      <AwardPage award={award} mediaBase={PANEL_MEDIA_BASE} />
    </>
  );
}
