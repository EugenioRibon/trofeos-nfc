import { getSessionInfo } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { qrPng, stickerUrl } from "@/lib/qr";
import { NotFoundError } from "@/server/errors";
import { getSticker } from "@/server/stickers";

/** PNG del QR de una pegatina (solo para su organización). */
export async function GET(
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
): Promise<Response> {
  const info = await getSessionInfo();
  if (!info?.scope.organizationId) return new Response(null, { status: 401 });
  const { id } = await ctx.params;
  try {
    const sticker = await getSticker(info.scope, id);
    const png = await qrPng(stickerUrl(getEnv().APP_URL, sticker.code, "qr"));
    return new Response(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="qr-${sticker.code}.png"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    if (err instanceof NotFoundError) return new Response(null, { status: 404 });
    throw err;
  }
}
