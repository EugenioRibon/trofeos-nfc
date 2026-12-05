import { after } from "next/server";
import { getEnv } from "@/lib/env";
import { t } from "@/lib/i18n";
import { getOpensRateLimiter } from "@/lib/rate-limit";
import { recordOpen } from "@/server/opens";
import { clientIp, handleScan, UNAVAILABLE_PATH } from "@/server/scan";

type Ctx = { params: Promise<{ code: string }> };

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * /t/[codigo]: la pegatina (NFC) y el QR (?o=qr) llegan aquí. Responde la
 * redirección primero; la apertura se registra con after(), ya enviada la
 * respuesta. 302 y no 301: la pegatina puede reasignarse a otro premio.
 */
export async function GET(request: Request, ctx: Ctx): Promise<Response> {
  const { code } = await ctx.params;
  const url = new URL(request.url);
  const env = getEnv();
  const outcome = await handleScan(
    {
      code,
      origin: url.searchParams.get("o"),
      userAgent: request.headers.get("user-agent"),
      ip: clientIp(request.headers),
    },
    getOpensRateLimiter(env.RATE_LIMIT_OPENS_PER_MINUTE),
  );

  if (outcome.kind === "rate_limited") {
    return new Response(rateLimitedHtml(), {
      status: 429,
      headers: { ...NO_STORE, "Retry-After": "60", "Content-Type": "text/html; charset=utf-8" },
    });
  }

  if (outcome.open) {
    const open = outcome.open;
    after(async () => {
      try {
        await recordOpen(open);
      } catch (err) {
        console.error("No se pudo registrar la apertura", err);
      }
    });
  }

  const location = outcome.kind === "redirect" ? outcome.location : UNAVAILABLE_PATH;
  return new Response(null, { status: 302, headers: { ...NO_STORE, Location: location } });
}

/** Página mínima para el 429, con la misma estética que el resto, sin React. */
function rateLimitedHtml(): string {
  const { title, body } = t.public.rateLimited;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><style>html{background:#0e0e10;color:#ece7dd;font-family:system-ui,sans-serif}body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:1.5rem;text-align:center}hr{width:3.5rem;border:0;border-top:1px solid #b08d57;margin:0 auto 1rem}h1{font-family:Georgia,serif;font-weight:400;font-size:1.75rem;margin:0 0 .75rem}p{color:#a39e93;max-width:32rem;margin:0}</style></head><body><main><hr><h1>${title}</h1><p>${body}</p></main></body></html>`;
}
