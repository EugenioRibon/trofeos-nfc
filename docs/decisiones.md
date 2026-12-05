# Decisiones de arquitectura

Registro breve de las decisiones relevantes y su motivo. Fecha en cada entrada.

## 2026-12-01 · Next.js 16, Prisma 7, TypeScript 5.9

El plan hablaba de Next 15, pero la versión estable es la 16 (Turbopack por defecto, `proxy.ts` en lugar de `middleware.ts`, ESLint en formato plano, `next lint` eliminado). Se adopta la 16 para no partir de una versión ya superada. Cache Components (`cacheComponents`) queda desactivado: la página pública se renderiza de forma dinámica y la caché se abordará cuando haya medidas de rendimiento reales.

Prisma se fija en la versión 7 (`prisma@7`, `@prisma/client@7`, `@prisma/adapter-pg@7`) porque `latest` apunta a la 8, aún en candidata, y el adaptador de Better Auth no la soporta. Prisma 7 exige `prisma.config.ts`, un adaptador de driver (`pg`) y cliente generado en `src/generated` (ignorado por git; `prisma generate` lo crea). TypeScript se fija en 5.9: la 7 (nuevo compilador) es demasiado reciente para el ecosistema.

Aviso conocido: `@prisma/adapter-pg` emite una deprecación de `pg` ("client.query() when the client is already executing a query") con consultas que incluyen varias relaciones dentro de una transacción. Es un fallo abierto en Prisma, hoy inofensivo; conviene actualizar el adaptador cuando lo corrijan.

## 2026-12-01 · Node 22 (no 23)

Prisma 7 rechaza Node 23 (versión impar, sin soporte). `.nvmrc` fija la 22 LTS; la 24 también vale.

## 2026-12-01 · RustFS como S3 local en lugar de MinIO

Las imágenes `minio/minio` ya no existen en Docker Hub ni en quay.io sin cuenta. RustFS (Apache 2.0, imagen `rustfs/rustfs:1.0.7`, API S3) ocupa su lugar en `docker-compose`. No afecta al código: todo pasa por la interfaz `Storage` y el SDK de AWS, que es lo que se usará en producción contra S3, R2 o B2.

CORS para subidas directas desde el navegador se configura con la API estándar `PutBucketCors` (`npm run storage:init`, incluido en `dev:all`), válida también en los proveedores de producción.

## 2026-12-01 · npm con `legacy-peer-deps`

npm 10 falla con un error interno ("edgesOut") al resolver los peers opcionales de Vitest 5. `.npmrc` fija `legacy-peer-deps=true` para que `npm install` sea reproducible; por eso `vite` aparece instalado de forma explícita.

## 2026-12-01 · Entrega de medios a través de la app (`/m/…`)

Los originales son privados. Las versiones procesadas se sirven por una ruta de la aplicación que comprueba que el medio pertenece a un premio publicado y no borrado, y transmite el objeto con soporte de `Range` (necesario para que iOS reproduzca vídeo) y caché larga. Ventajas: despublicar retira el contenido al instante, las claves del bucket no se exponen y en local basta un túnel HTTPS para probar con un móvil. La URL pública es `/m/media/[id]/[variante]?v=[versión]`; la versión viene del sufijo aleatorio de la clave, así cada reprocesado invalida la caché. `MEDIA_DELIVERY=presigned` deja preparada la alternativa de redirigir a una URL firmada de corta duración (CDN).

## 2026-12-01 · Cola de trabajos en Postgres

El procesado de vídeo y fotos lo hace un proceso worker aparte (`worker/index.ts`) que toma trabajos de la tabla `Job` con `SELECT … FOR UPDATE SKIP LOCKED`. Evita añadir Redis y funciona con varios workers. Reintentos con espera creciente y recuperación de trabajos huérfanos. Si el volumen crece, las mismas funciones (`enqueueJob`, `claimNextJob`…) pueden implementarse sobre una cola gestionada.

## 2026-12-01 · `VideoPipeline` con ffmpeg local

Interfaz `VideoPipeline` (`probe`, `process`) con una implementación `ffmpeg-local` que genera un MP4 H.264/AAC de hasta 1280 px con `faststart` y un póster JPEG (más WebP). Los binarios vienen de `ffmpeg-static` y `ffprobe-static` (npm): sin instalación manual y el mismo binario en local y en contenedor; `FFMPEG_PATH` permite otro. Un servicio gestionado se integraría implementando la misma interfaz (subir, esperar el resultado dentro de `process`). No se ha elegido proveedor.

## 2026-12-01 · Better Auth

Email y contraseña, sesiones en base de datos con cookie segura, campos propios `role` y `organizationId` en el usuario, límite de intentos integrado. El alta pública está desactivada (`disableSignUp`); los usuarios los crea el administrador escribiendo usuario y cuenta `credential` con el hash de Better Auth, lo que verifica una prueba de inicio de sesión real.

## 2026-12-01 · Borrado lógico explícito

`Award` y `Media` tienen `deletedAt`. En lugar de una extensión de Prisma que filtre de forma implícita, los servicios filtran `deletedAt: null` de forma explícita y las pruebas lo cubren. Es más visible y evita sorpresas con `findUnique` y relaciones.

## 2026-12-01 · Códigos de pegatina

10 caracteres en base32 Crockford (sin I, L, O, U) generados con `crypto.randomBytes`: 50 bits, no enumerables y legibles a mano. La resolución normaliza mayúsculas y los caracteres confundibles. El slug del premio es independiente del código: reasignar una pegatina no exige regrabarla.

## 2026-12-01 · Aperturas sin datos personales

`Open` guarda fecha, origen (NFC o QR), tipo de dispositivo y sistema, derivados del User-Agent en el momento y sin almacenarlo. No se guarda IP, ni completa ni truncada.

## 2026-12-01 · Textos centralizados sin librería de i18n

Un diccionario tipado en `src/lib/i18n/es.ts`. Un solo idioma por ahora; añadir otro es otro archivo con las mismas claves. Se evita next-intl mientras no haya enrutado por idioma.

## 2026-12-01 · Sistema de diseño propio con CSS Modules y tokens

Tokens en `src/styles/tokens.css` (color, tipografía, espaciado, forma, movimiento) con dos paletas: clara para el panel y oscura para la página pública, activada por `.public-root` o `data-theme="dark"`. Componentes con CSS Modules, sin Tailwind ni librería de UI: el alcance es pequeño y el resultado debe parecer una pieza hecha a medida. Tipografías Fraunces (display, ejes `opsz` y `SOFT`) e Inter, autoalojadas con `next/font`. El acento lo fija cada organización mediante la variable `--accent` en la raíz de la página; se usa en filetes, etiquetas y el botón de reproducción, no como fondo de texto largo, para que un color de marca flojo no rompa el contraste.

## 2026-12-01 · Fotos con `<img srcset>` en lugar de `next/image`

El pipeline ya genera tres anchos en WebP por foto. Usar `next/image` añadiría un optimizador en tiempo de ejecución que volvería a descargar y procesar las mismas imágenes. Las fotos se sirven con `srcset` y `sizes`, con dimensiones explícitas para evitar saltos de maquetación, y la regla de lint correspondiente queda desactivada con ese motivo.

## 2026-12-01 · Revelación y vídeo

La entrada de la página es una secuencia CSS de tres tiempos (evento, filete, premio y premiado) con retardos escalonados; con `prefers-reduced-motion` todo aparece de golpe. El vídeo no se reproduce solo: póster y botón grande, y al primer toque arranca con sonido y controles nativos (`playsInline` para iOS). La caché de `/m/…` es de un día; la URL incluye la versión de la variante, de modo que un reprocesado nunca sirve el archivo antiguo y la retirada de un premio deja de servir el contenido en cuanto expira la copia del navegador.

## 2026-12-01 · `/t/[codigo]`: redirección 302 y registro con `after()`

La ruta es un manejador HTTP, no una página: responde `302` con `Cache-Control: no-store` y registra la apertura con `after()` de Next, que se ejecuta una vez enviada la respuesta. Es `302` y no `301` porque una pegatina puede reasignarse y los navegadores guardan los `301` para siempre. Los casos no disponibles (código inválido, pegatina libre o desactivada, premio sin publicar) redirigen a `/no-disponible`, una página estática sin indexar. La lógica de decisión está en `src/server/scan.ts`, sin red ni escritura, para probarla sin servidor.

Se registra la apertura cuando la pegatina existe, con premio si está asignada y publicada y sin él en caso contrario: así el organizador ve escaneos de pegatinas aún libres. Las vistas previas de mensajería y rastreadores (WhatsApp, Facebook, Telegram, bots) se redirigen pero no cuentan, porque siguen el enlace cada vez que alguien lo comparte. El límite por IP (`RATE_LIMIT_OPENS_PER_MINUTE`, 300 por defecto porque los invitados de una gala comparten la IP pública de la Wi-Fi del local) devuelve `429` con `Retry-After` y una página mínima en HTML; la IP se toma de `X-Forwarded-For`, lo que solo es fiable detrás de un proxy propio o del proveedor de despliegue.

## 2026-12-05 · Autenticación y sesión en el panel

Better Auth sirve `/api/auth/*` con `toNextJsHandler`; el cliente React inicia y cierra sesión. `src/proxy.ts` hace una comprobación optimista de la cookie para `/panel` y `/admin`; la comprobación real (`getSessionInfo`) consulta la base de datos en cada petición, sin caché en cookie, para que un cambio de rol u organización sea inmediato. El alcance (`Scope`) se construye desde la sesión y es lo único que reciben los servicios.

`trustedOrigins` incluye `APP_URL`, `BETTER_AUTH_URL` y `localhost:3000`: al probar por un túnel HTTPS, la API rechaza con 403 cualquier inicio de sesión desde un origen distinto, así que el panel debe abrirse por la misma URL que figura en `.env`. Las cookies son `Secure` solo si `APP_URL` es HTTPS.

## 2026-12-05 · Subida directa en dos pasos

El navegador pide una URL firmada (`requestMediaUpload`, que crea el registro en estado `UPLOADING`), sube con `PUT` directamente al almacenamiento mostrando progreso, y confirma (`completeMediaUpload`), que comprueba con `HEAD` que el objeto existe antes de encolar el procesado. El panel sondea el estado cada dos segundos hasta `READY` o `FAILED`. Ni el servidor web ni Next tocan los bytes del vídeo. Las claves de logo que llegan del formulario se validan contra el prefijo de la organización para que nadie referencie archivos ajenos.

## 2026-12-05 · Entrega privada `/panel/m/…` y vista previa

La ruta pública `/m` solo sirve medios de premios publicados. El panel necesita ver borradores, así que `/panel/m/[id]/[variante]` exige sesión y propiedad del medio y reutiliza la misma respuesta con `Range` (caché privada corta). La página del premio es un componente (`AwardPage`) que recibe la base de URLs de medios: la ruta pública usa `/m` y la vista previa del panel, `/panel/m`.

## 2026-12-05 · El worker sobrevive a cortes de base de datos

Al caerse Postgres el worker salía con error y `tsx watch` no lo reiniciaba, dejando trabajos en cola. Ahora captura los fallos de conexión, espera con retroceso exponencial (hasta 30 s) y, al recuperar, rescata los trabajos huérfanos. En producción conviene además un supervisor de procesos.

## 2026-12-05 · Pruebas de extremo a extremo con Playwright

`e2e/panel-flow.spec.ts` recorre el flujo del organizador contra el servidor de desarrollo: acceso, evento, alta rápida y en lote, subida de vídeo y fotos (generados al vuelo con ffmpeg y sharp, sin binarios en el repo), consentimiento, publicación, página pública y despublicación. Reutiliza el servidor si ya está en marcha y lo arranca si no. Deja eventos "Gala de prueba" en la base de desarrollo; `npm run db:seed` la limpia.

## 2026-12-05 · Pegatinas, QR y hoja imprimible

Los lotes son la unidad de trabajo: se generan por cantidad, se imprimen por lote y se filtran por lote. El QR lleva exactamente al mismo `/t/[codigo]` que la pegatina NFC, con `?o=qr` para distinguir el origen en la actividad. El PNG (1024 px, corrección M) sirve para imprimir a 3 cm; el ZIP incluye un PNG por código y un `indice.csv` con URL, premio y premiado para la imprenta. La hoja imprimible usa QR en SVG y vive en `/imprimir/pegatinas/[lote]`, fuera de `/panel`, para que se imprima sin la barra del panel; exige sesión igual que el resto.

La asignación se hace con un selector por fila que guarda al cambiar: el día de la gala se asigna o reasigna en segundos desde el móvil. Desactivar una pegatina conserva su premio por si se reactiva, pero `/t` deja de redirigir al instante.

## 2026-12-05 · Límite de intentos de Better Auth solo en producción

Better Auth limita el inicio de sesión a 3 intentos por IP cada 10 segundos. Activado en desarrollo hacía fallar las pruebas de extremo a extremo (varios inicios de sesión seguidos). Queda activado solo con `NODE_ENV=production`.

## 2026-12-05 · Administración de plataforma mínima

`/admin` (rol `PLATFORM_ADMIN`) crea y edita organizaciones y da de alta usuarios con contraseña inicial; no hay invitaciones por correo (fuera de alcance). El propio organizador edita nombre, color de acento y logo en `/panel/organizacion`. Los administradores no pertenecen a ninguna organización: si necesitan ver un panel, se les crea un usuario miembro.

## 2026-12-05 · Tipos de rutas de Next en `typecheck`

`next build` deja tipos de rutas en `.next/types` que quedan obsoletos al añadir rutas, y el validador del servidor de desarrollo los compara. `npm run typecheck` ejecuta `next typegen` antes de `tsc` para que los tipos siempre reflejen las rutas actuales.

## 2026-12-05 · Etapa f: rendimiento y accesibilidad

Medido con Lighthouse (móvil, aceleración simulada) sobre la compilación de producción de la página pública del premio con vídeo y cuatro fotos: rendimiento 100, accesibilidad 100, buenas prácticas 100, SEO 100. Primer pintado 0,6 s, LCP 0,6 s, bloqueo total 20 ms, desplazamiento de maquetación 0, peso total 590 KiB. La página de no disponible: 100 en todo salvo SEO (60) por el `noindex` deliberado.

Hallazgo: `text-wrap: pretty` en la motivación costaba 1,4 s de maquetado en móvil con la fuente variable (bloqueo total 1.380 ms y rendimiento 75). Se ha retirado; `text-wrap: balance` en el nombre del premiado y `text-rendering: optimizeLegibility` no tienen coste medible y se conservan.

Las fuentes suman 312 KiB (Fraunces variable normal e itálica, Inter). Es el mayor peso de la página; la itálica (118 KiB) solo viste la motivación. Si hiciera falta recortar en conexiones lentas, el primer candidato es sustituirla por la normal en peso ligero.

Accesibilidad automática con axe (WCAG 2.1 A y AA) en la página pública, no disponible, acceso, eventos, detalle de evento y premio, pegatinas, actividad y organización: sin violaciones de ninguna severidad una vez añadidos títulos de documento a todas las páginas del panel. Lo que axe no mide se revisó a mano en el diseño: contraste, foco visible, textos alternativos de las fotos, vídeo con controles nativos y animaciones desactivables.
