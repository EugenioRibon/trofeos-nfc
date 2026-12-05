import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { AwardPage, describeAward } from "@/components/award/AwardPage";
import { t } from "@/lib/i18n";
import { videoUrls } from "@/lib/media/urls";
import { getPublicAwardBySlug } from "@/server/public";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0e0e10",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const award = await getPublicAwardBySlug(slug);
  if (!award) {
    return { title: t.public.unavailable.title, robots: { index: false, follow: false } };
  }
  const title = `${award.recipientName} · ${award.title}`;
  const description = describeAward(award);
  const video = award.video ? videoUrls(award.video.id, award.video.variants) : null;
  const posterJpg = award.video?.variants["poster-jpg"];
  const poster = video?.posterJpg
    ? [{ url: video.posterJpg, width: posterJpg?.width, height: posterJpg?.height }]
    : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/p/${award.slug}` },
    openGraph: {
      title,
      description,
      type: "article",
      url: `/p/${award.slug}`,
      siteName: award.organization.name,
      locale: "es_ES",
      images: poster,
    },
    twitter: { card: poster ? "summary_large_image" : "summary", title, description },
    robots: award.visibility === "UNLISTED" ? { index: false, follow: false } : undefined,
  };
}

export default async function PublicAwardPage({ params }: Props) {
  const { slug } = await params;
  const award = await getPublicAwardBySlug(slug);
  if (!award) notFound();
  return <AwardPage award={award} />;
}
