import type { NextConfig } from "next";

// Si la app se expone por un túnel HTTPS para probar con un móvil, el servidor
// de desarrollo debe aceptar peticiones desde ese origen.
const appUrl = process.env.APP_URL;
const devOrigins = appUrl && !appUrl.includes("localhost") ? [new URL(appUrl).host] : [];

const nextConfig: NextConfig = {
  // Renderizado dinámico clásico. Cache Components queda para más adelante
  // (ver docs/decisiones.md).
  cacheComponents: false,
  serverExternalPackages: ["sharp", "ffmpeg-static", "ffprobe-static"],
  allowedDevOrigins: devOrigins,
  images: {
    // Las fotos se sirven ya redimensionadas por /m/...; next/image solo para logos.
    formats: ["image/webp"],
  },
};

export default nextConfig;
