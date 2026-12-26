# Trofeos NFC

Una pegatina NFC (con QR de respaldo) en un trofeo abre, sin app, la página del premio con el vídeo del discurso y las fotos de la entrega. El cliente es el organizador de la gala; el usuario es el premiado y la gente a la que se lo enseña.

Estado: **versión 1 completa** (etapas a-f). Pendiente solo lo que exige decisión de despliegue, listado al final. Plan completo en [docs/plan.md](docs/plan.md); decisiones en [docs/decisiones.md](docs/decisiones.md).

## Arranque en local

Requisitos: Docker Desktop, Node 22 o 24 (hay `.nvmrc`: `nvm use`) y npm. No hace falta instalar ffmpeg: viene como paquete npm.

```bash
npm install
npm run dev:all
```

`dev:all` crea el `.env` la primera vez (`npm run env:init`: credenciales locales tomadas de `docker-compose.yml`, secreto de sesión y contraseñas de ejemplo generadas al azar; el repositorio no contiene ninguna credencial), levanta Postgres y el almacenamiento S3 (RustFS) con Docker Compose, aplica las migraciones, crea el bucket con CORS, carga los datos de ejemplo si la base está vacía y arranca la web (http://localhost:3000) y el worker de procesado.

Datos de ejemplo (`npm run db:seed` los recarga): una organización ficticia, "Premios Jurídicos de Madrid, XII edición", cinco premios (cuatro publicados), vídeos y fotos sintéticos, doce pegatinas y aperturas de los últimos 30 días. El seed imprime los enlaces `/t/[codigo]` de las pegatinas asignadas y los accesos:

| Rol                 | Usuario                              | Contraseña           |
| ------------------- | ------------------------------------ | -------------------- |
| Admin de plataforma | `admin@trofeos.local`                | `admin-trofeos-2026` |
| Organizador         | `organizador@premiosjuridicos.local` | `organizador-2026`   |

Consola del almacenamiento: http://localhost:9001 (usuario `trofeos`, contraseña `trofeos-secret`).

### Comandos

| Comando                                                 | Qué hace                                                                          |
| ------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `npm run dev`                                           | Solo la web (con Docker ya levantado)                                             |
| `npm run worker`                                        | Solo el worker de procesado                                                       |
| `npm run db:migrate`                                    | Crea una migración a partir de cambios en `prisma/schema.prisma`                  |
| `npm run db:deploy`                                     | Aplica migraciones pendientes                                                     |
| `npm run db:seed`                                       | Recarga los datos de ejemplo                                                      |
| `npm run db:reset`                                      | Borra la base de datos y vuelve a migrar                                          |
| `npm test`                                              | Pruebas unitarias e integración (usa `trofeos_test`, nunca la base de desarrollo) |
| `npm run e2e`                                           | Pruebas de extremo a extremo (Playwright; etapa f)                                |
| `npm run lint` / `npm run typecheck` / `npm run format` | Calidad                                                                           |

Para empezar de cero: `docker compose down -v && npm run dev:all`.

## Variables de entorno

Todas están documentadas en [.env.example](.env.example). Resumen:

| Variable                                | Uso                                                                                                     |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `APP_URL`                               | URL pública de la app. Con un túnel HTTPS, ponla aquí: se usa en enlaces, Open Graph y CORS del bucket. |
| `DATABASE_URL`, `DATABASE_URL_TEST`     | Postgres de desarrollo y de pruebas.                                                                    |
| `STORAGE_*`                             | Endpoint, bucket y credenciales S3. En producción, las del proveedor.                                   |
| `STORAGE_PUBLIC_ENDPOINT`               | Endpoint que ve el navegador para subir (si difiere del que ve el servidor).                            |
| `MEDIA_DELIVERY`                        | `proxy` (la app sirve los medios por `/m/…`) o `presigned` (redirige a URL firmada).                    |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Autenticación. Genera el secreto con `openssl rand -base64 32`.                                         |
| `FFMPEG_PATH`, `FFPROBE_PATH`           | Opcionales; por defecto los binarios de npm.                                                            |
| `RATE_LIMIT_OPENS_PER_MINUTE`           | Límite por IP en `/t/[codigo]`.                                                                         |
| `SEED_*`                                | Credenciales de los usuarios de ejemplo.                                                                |

## Probar con un móvil real (HTTPS)

NFC y la API de compartir exigen HTTPS. La forma más sencilla es un túnel hacia el puerto 3000:

```bash
npx cloudflared tunnel --url http://localhost:3000
```

Copia la URL `https://….trycloudflare.com` que imprime en `APP_URL` y `BETTER_AUTH_URL` del `.env`, reinicia `npm run dev:all` (actualiza el CORS del bucket) y abre `https://…/t/[codigo]` en el móvil. Mientras el túnel esté en `.env`, entra al panel también por la URL del túnel: por seguridad, el inicio de sesión rechaza orígenes distintos de los configurados. Al terminar, devuelve ambas variables a `http://localhost:3000`. Para comprobar el registro de aperturas sin panel (llega en la etapa e), consulta la tabla `Open`:

````bash
docker exec trofeos-postgres psql -U trofeos -d trofeos -c 'select "occurredAt", source, "deviceType", "deviceOs" from "Open" order by "occurredAt" desc limit 5'
``` Los vídeos y fotos se sirven a través de la app (`MEDIA_DELIVERY=proxy`), así que un solo túnel basta. Alternativa sin servicio externo: ngrok, o un certificado local con `mkcert` si el móvil está en la misma red.

## Panel del organizador

Entra en http://localhost:3000/panel con el usuario organizador del seed (contraseña en `SEED_ORG_PASSWORD` de tu `.env`). Desde ahí:

- **Eventos**: crear y editar, con patrocinadores y sus logos.
- **Premios** de un evento: alta rápida uno a uno o en lote pegando una lista; ficha con subida de vídeo y fotos con progreso, vista previa privada, consentimiento, publicar y despublicar.
- **Pegatinas**: generar lotes, asignar y reasignar desde un selector, desactivar, QR en PNG por pegatina, ZIP del lote con índice CSV y hoja imprimible con código y premio para el día de la gala.
- **Actividad**: aperturas por evento y por premio, con origen (NFC o QR), sistema y dispositivo, y las últimas aperturas.
- **Organización**: nombre, color de acento y logo que adopta la página pública.

El administrador de la plataforma (`admin@trofeos.local`, contraseña en `SEED_ADMIN_PASSWORD`) gestiona organizaciones y usuarios en http://localhost:3000/admin.

## Grabar una pegatina NTAG

1. Instala en el móvil una app de escritura NFC (por ejemplo "NFC Tools", en iOS y Android).
2. Añade un registro de tipo **URL** con `https://TU-DOMINIO/t/CODIGO` (el código sale en el panel o en el seed). Solo mayúsculas y números; sin `?o=qr`, ese parámetro es para el QR.
3. Escribe el registro en la pegatina (NTAG213 o NTAG215 funcionan; el enlace ocupa menos de 60 bytes).
4. Opcional: protege la pegatina contra escritura desde la misma app para que nadie la regrabe.
5. Acerca el móvil al trofeo: en iPhone (XS o posterior) y Android se abre el enlace sin ninguna app.

Las pegatinas se reasignan desde el panel sin regrabarlas: el código es fijo, el premio al que apunta no.

## Estructura

````

prisma/ esquema, migraciones y seed
src/app/ rutas y pantallas (Next.js App Router)
src/server/ servicios de dominio con alcance por organización
src/lib/ adaptadores: db, storage (S3), video (ffmpeg), images, queue, auth, i18n, rate-limit
src/components/ sistema de diseño y componentes (etapa b)
worker/ proceso de procesado de medios
scripts/ arranque único e inicialización del bucket
tests/ Vitest (unit + integration) e2e/ Playwright
docs/ plan y decisiones

```

## Criterios de aceptación y cómo se comprueban

| Criterio | Cómo se verifica |
|---|---|
| Con un comando levanto todo en local con datos de ejemplo | `npm run dev:all` (`docker compose down -v` antes para partir de cero) |
| Crear evento, premio con vídeo y fotos, publicar y asignar pegatina en menos de tres minutos | `npm run e2e`: `panel-flow` y `stickers-admin` hacen el recorrido completo en menos de 15 s con archivos de prueba; con un vídeo real de un minuto el procesado añade entre 20 y 40 s |
| Desde el móvil, `/t/[codigo]` lleva a la página y el vídeo empieza al primer toque; buena nota de rendimiento | `acceptance.spec.ts` en iPhone emulado; Lighthouse móvil sobre producción: 100 / 100 / 100 / 100 (ver `docs/decisiones.md`) |
| Reasignar una pegatina sin regrabarla y desactivar otra | `stickers-admin.spec.ts` y `tests/integration/stickers.test.ts` |
| Un usuario de una organización no puede acceder a nada de otra | `acceptance.spec.ts` (panel, vista previa y medios privados) y `tests/integration/isolation.test.ts` (todos los servicios) |
| Las pruebas pasan y el lint no da errores | `npm test`, `npm run e2e`, `npm run lint`, `npm run typecheck` |

Para repetir la medición de rendimiento: compila y arranca producción (`npm run build && npx next start -p 3001`) y ejecuta `npx lighthouse http://localhost:3001/p/<slug> --output=html` con Chrome instalado.

## Pendiente para producción

- **Despliegue**: Dockerfile para web y worker, o plataforma Node con un proceso worker aparte bajo un supervisor que lo reinicie. Postgres gestionado; `prisma migrate deploy` en el despliegue. `BETTER_AUTH_URL` y `APP_URL` con el dominio final.
- **Almacenamiento**: bucket en S3, R2 o B2 con las variables `STORAGE_*`; CORS lo aplica `npm run storage:init`. Valorar `MEDIA_DELIVERY=presigned` con CDN si el tráfico lo pide.
- **Vídeo**: el pipeline local con ffmpeg sirve para volúmenes modestos; para escalar, implementar `VideoPipeline` con un servicio gestionado (decisión pendiente, no elegir sin consultar).
- **Límite de peticiones**: la implementación en memoria vale para una instancia. Con varias, implementar `RateLimiter` sobre Redis.
- **Cola**: la cola en Postgres soporta varios workers; vigilar la tabla `Job` y purgar los terminados.
- **Correo**: Better Auth está listo para restablecer contraseñas e invitaciones; falta un proveedor de correo (fuera de alcance ahora).
- **Secretos**: `BETTER_AUTH_SECRET` y credenciales reales solo en el entorno de despliegue.
- **Limpieza de objetos**: los borrados lógicos no eliminan archivos del bucket; añadir una tarea de purga.
- **Dependencias**: `npm audit` muestra avisos en dependencias solo de desarrollo (CLI de Prisma); revisar antes de desplegar.
- **Node 22 o 24**: Prisma 7 no admite Node 23 (versión impar sin soporte).
```

## Licencia

MIT. Ver [LICENSE](LICENSE).
