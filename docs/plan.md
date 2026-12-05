# Plan de construcción — v1 (local)

Fecha: 2026-12-01. Estado: ejecutado por completo (etapas a-f, terminadas el 2026-12-05). Ajustes tras el arranque: Next 16 en lugar de 15, Prisma 7 fijado, RustFS en lugar de MinIO. Ver docs/decisiones.md.

## 1. Arquitectura

Una sola aplicación Next.js (App Router, TypeScript estricto) con dos procesos en local:

- **web**: Next.js. Páginas públicas renderizadas en servidor (`/p`, `/t`), panel privado (`/panel`, `/admin`) con Server Actions validadas con Zod.
- **worker**: proceso Node (`npm run worker`) que consume una cola de trabajos en Postgres y ejecuta el `VideoPipeline` (ffmpeg) y el procesado de fotos (sharp). Sin Redis: la cola es una tabla con `SELECT … FOR UPDATE SKIP LOCKED`.

Infraestructura local en `docker compose`: Postgres 16 y un almacenamiento S3 (RustFS, imagen fijada). Un comando (`npm run dev:all`) levanta contenedores, aplica migraciones, siembra datos y arranca web + worker.

Capas, de fuera a dentro:

1. `app/` rutas y pantallas. Sin lógica de negocio: llaman a servicios.
2. `server/` servicios de dominio (eventos, premios, medios, pegatinas, aperturas, organizaciones). Toda función recibe un `Scope` derivado de la sesión (`organizationId`, rol) y filtra por organización. Aquí viven las reglas: no publicar sin consentimiento, despublicar retira el premio al instante, estados de pegatina.
3. `lib/` adaptadores detrás de interfaces propias:
   - `Storage` (S3): `createUploadUrl`, `getObjectStream`, `delete`, `publicUrl`. Implementación `s3` (AWS SDK v3) válida para MinIO, S3, R2 o Backblaze cambiando variables de entorno.
   - `VideoPipeline`: `enqueue(mediaId)` + `process(job)`. Implementación `ffmpeg-local`. Sustituible por un servicio gestionado implementando la misma interfaz y un webhook.
   - `ImagePipeline`: sharp, genera 3 tamaños WebP + póster JPEG.
   - `RateLimiter`: memoria (local, una instancia). En producción, misma interfaz con Redis/Upstash.
   - `auth`: Better Auth con adaptador Prisma.
   - `i18n`: diccionario tipado en `es.ts` y helper `t()`. Un idioma ahora, traducible sin tocar componentes.
4. `prisma/` esquema, migraciones versionadas, `seed.ts`.

**Entrega de medios.** Los originales son privados. Las versiones procesadas se sirven por la ruta `/m/[...clave]`, que comprueba que el premio está publicado y transmite el objeto con cabeceras de caché largas. En local esto permite probar con un móvil con un solo túnel HTTPS y hace que despublicar sea inmediato. En producción la misma ruta puede responder con una redirección a una URL firmada de corta duración o a un CDN (`MEDIA_DELIVERY=proxy|presigned`). Las subidas van directas del navegador al bucket con URL firmada PUT (CORS configurado al arrancar).

**Apertura de pegatina.** `/t/[codigo]` resuelve la pegatina, responde la redirección 302 y registra la apertura con `after()` de Next, fuera del camino de la respuesta. Código de pegatina: 10 caracteres Crockford base32 generados con `crypto.randomBytes` (50 bits, no enumerable). Límite de peticiones por IP en la ruta.

**Multiorganización.** Todas las tablas de dominio llevan `organizationId` (Premio lo hereda del evento pero lo guarda también para filtrar barato). Pruebas de integración que crean dos organizaciones y verifican que ningún servicio cruza datos.

**Borrado lógico** (`deletedAt`) en Premio y Medio, con extensión de Prisma que lo filtra por defecto. `createdAt`/`updatedAt` en todo.

## 2. Estructura de carpetas

```
.
├── docker-compose.yml          # postgres + minio (+ creación del bucket y CORS)
├── .env.example
├── package.json                # scripts: dev, dev:all, worker, db:*, test, e2e, lint
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts                 # evento jurídico ficticio con premios, medios y pegatinas
├── src/
│   ├── app/
│   │   ├── (public)/p/[slug]/        # página del premio
│   │   ├── (public)/t/[code]/        # redirección + registro de apertura
│   │   ├── (public)/no-disponible/   # premio no disponible
│   │   ├── m/[...key]/route.ts       # entrega de medios procesados
│   │   ├── (auth)/acceso/            # inicio de sesión
│   │   ├── panel/                    # eventos, premios, pegatinas, actividad
│   │   ├── admin/                    # organizaciones y usuarios (rol plataforma)
│   │   └── api/auth/[...all]/        # Better Auth
│   ├── components/
│   │   ├── ui/                 # sistema de diseño: tokens.css, Button, Field, Card, Dialog, Badge…
│   │   ├── award/              # Reveal, VideoPlayer, Gallery, AwardSheet, Sponsors
│   │   └── panel/              # tablas, formularios, Uploader con progreso
│   ├── server/                 # servicios de dominio (scope por organización)
│   │   ├── scope.ts
│   │   ├── events.ts  awards.ts  media.ts  stickers.ts  opens.ts  orgs.ts
│   │   └── schemas/            # esquemas Zod por entidad
│   ├── lib/
│   │   ├── db.ts               # Prisma + extensión soft delete
│   │   ├── storage/            # interfaz + implementación S3
│   │   ├── video/              # interfaz VideoPipeline + ffmpeg-local
│   │   ├── images/             # sharp
│   │   ├── queue/              # cola en Postgres
│   │   ├── auth/               # Better Auth, helpers de sesión y roles
│   │   ├── rate-limit/
│   │   ├── i18n/               # es.ts + t()
│   │   ├── codes.ts            # códigos de pegatina y slugs
│   │   └── device.ts           # tipo de dispositivo desde User-Agent, sin datos personales
│   ├── styles/                 # tokens y base global
│   └── proxy.ts                # protección de /panel y /admin (Next 16)
├── worker/index.ts             # bucle de trabajos
├── tests/                      # vitest: unit + integration (BD de pruebas en Docker)
├── e2e/                        # playwright
├── docs/
│   ├── plan.md
│   └── decisiones.md
└── README.md
```

## 3. Dependencias y justificación

Producción:

| Paquete                                               | Por qué                                                                                                                                                                                                                             |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next` 16, `react` 19                                 | App Router, Server Actions, `after()`, `next/font` para tipografías autoalojadas.                                                                                                                                                   |
| `@prisma/client`, `prisma`                            | Esquema tipado, migraciones versionadas, seed.                                                                                                                                                                                      |
| `better-auth`                                         | Email y contraseña de serie, sesiones en BD con cookie segura, campos extra en usuario (rol, organización), límite de intentos integrado, adaptador Prisma, mantenimiento activo. Sin alta pública: los usuarios los crea el admin. |
| `zod`                                                 | Esquemas de validación en servidor; los mismos tipos alimentan los formularios.                                                                                                                                                     |
| `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` | Único cliente S3 válido para MinIO y para cualquier proveedor en producción.                                                                                                                                                        |
| `ffmpeg-static` + `ffprobe-static`                    | Binario ffmpeg como dependencia npm: sin `brew`, mismo binario en local y en contenedor. Variable `FFMPEG_PATH` para usar otro.                                                                                                     |
| `sharp`                                               | Redimensionado de fotos y póster; es lo que usa Next internamente.                                                                                                                                                                  |
| `qrcode`                                              | PNG y SVG del QR en servidor.                                                                                                                                                                                                       |
| `fflate`                                              | ZIP de los PNG de un lote, sin dependencias.                                                                                                                                                                                        |
| `tsx`                                                 | Ejecutar worker y seed en TypeScript.                                                                                                                                                                                               |

Desarrollo y pruebas:

| Paquete                                                            | Por qué                                                    |
| ------------------------------------------------------------------ | ---------------------------------------------------------- |
| `typescript` (strict), `eslint` + `eslint-config-next`, `prettier` | Lint y formato.                                            |
| `vitest`                                                           | Unitarias e integración, rápido, sin configuración pesada. |
| `@playwright/test`                                                 | Extremo a extremo con emulación móvil (iPhone y Android).  |
| `@axe-core/playwright`                                             | Revisión de accesibilidad automática en la etapa f.        |

No se usa: Tailwind (sistema de diseño propio con CSS Modules y tokens), librerías de UI, reproductores de vídeo, next-intl (un solo idioma por ahora), Redis.

Versiones de Node: `.nvmrc` con 22 LTS; tu Node 23 funciona.

## 4. Modelo de datos (resumen de `schema.prisma`)

- `Organization`: id, name, slug (único), logoKey, accentColor, createdAt, updatedAt.
- `User` (Better Auth + campos propios): email, name, role (`PLATFORM_ADMIN` | `ORG_MEMBER`), organizationId (nulo para admin de plataforma). Tablas `Session`, `Account`, `Verification` de Better Auth.
- `Event`: organizationId, name, edition, date, venue, timestamps. `Sponsor`: eventId, name, logoKey, order.
- `Award`: organizationId, eventId, slug (único), recipientName, recipientTitle, category, citation, status (`DRAFT`|`PUBLISHED`), visibility (`PUBLIC`|`UNLISTED`), consentGiven, consentAt, publishedAt, deletedAt, timestamps.
- `Media`: awardId, organizationId, type (`VIDEO`|`PHOTO`), originalKey, processedKeys (JSON: variantes), posterKey, durationSec, width, height, processingStatus (`UPLOADING`|`QUEUED`|`PROCESSING`|`READY`|`FAILED`), order, deletedAt.
- `Sticker`: code (único), organizationId, awardId (opcional), status (`FREE`|`ASSIGNED`|`DISABLED`), batchId, timestamps.
- `Open`: stickerId, awardId (en el momento), occurredAt, source (`NFC`|`QR`), deviceType (`MOBILE`|`TABLET`|`DESKTOP`|`OTHER`), os (`IOS`|`ANDROID`|`OTHER`). Sin IP ni User-Agent completo.
- `Job`: type, payload JSON, status, attempts, runAt, lockedAt, error.

## 5. Orden de construcción

Cada etapa termina con pruebas, README y `docs/decisiones.md` al día, y una pausa para que lo pruebes.

- **a) Base.** Proyecto, lint/format, docker-compose, Storage, esquema y migración inicial, seed creíble ("Premios Jurídicos de Madrid, XII edición": cinco premios con vídeo y fotos de muestra generadas), `npm run dev:all`. Pruebas: servicios con scope y aislamiento entre organizaciones.
- **b) Diseño y página pública.** Tokens, componentes base, `/p/[slug]` completa (revelación, vídeo, ficha, galería, marca, compartir, metadatos). Pruebas de render y de que un premio no publicado o sin consentimiento no se sirve.
- **c) Redirección.** `/t/[codigo]`, registro con `after()`, página "no disponible", límite de peticiones, `/m` con comprobación de publicación. Pruebas de integración de estados.
- **d) Autenticación y panel.** Better Auth, roles, middleware, eventos, premios (uno a uno y en lote), subida directa con progreso, cola y worker con ffmpeg y sharp, vista previa, publicar/despublicar. Pruebas del pipeline y del aislamiento en el panel.
- **e) Pegatinas y actividad.** Lotes, asignar/reasignar/desactivar, QR PNG y ZIP, hoja imprimible, actividad por premio y evento. `/admin`.
- **f) Cierre.** Playwright del flujo principal (crear evento, premio, subir, publicar, asignar, abrir por `/t` en móvil emulado), Lighthouse móvil, axe, revisión final y sección "pendiente para producción".

## 6. Decisiones que te consulto

1. Almacenamiento local: RustFS (las imágenes de MinIO ya no están disponibles públicamente). Queda detrás de la interfaz Storage.
2. ffmpeg como paquete npm (`ffmpeg-static`) en lugar de instalarlo con Homebrew. Gratuito, sin pasos manuales.
3. Better Auth en lugar de Auth.js. Motivo arriba.
4. Dirección visual de la página del premio (se elige en la etapa b, ver propuesta en el mensaje).
