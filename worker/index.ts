import "dotenv/config";
import { db } from "@/lib/db";
import {
  claimNextJob,
  completeJob,
  failJob,
  JOB_TYPES,
  newWorkerId,
  requeueStaleJobs,
  type ProcessMediaPayload,
} from "@/lib/queue";
import { processMedia } from "@/server/media-processing";

/**
 * Worker de procesado. Toma trabajos de la cola en Postgres y los ejecuta.
 * Arranque: `npm run worker` (o dentro de `npm run dev:all`).
 */
const workerId = newWorkerId();
const IDLE_POLL_MS = 1500;
let stopping = false;

async function runJob(jobId: string, type: string, payload: unknown): Promise<void> {
  switch (type) {
    case JOB_TYPES.PROCESS_MEDIA: {
      const { mediaId } = payload as ProcessMediaPayload;
      console.log(`[${workerId}] procesando medio ${mediaId} (job ${jobId})`);
      await processMedia(mediaId);
      return;
    }
    default:
      throw new Error(`Tipo de trabajo desconocido: ${type}`);
  }
}

async function loop(): Promise<void> {
  console.log(`[${workerId}] worker en marcha`);
  const stale = await requeueStaleJobs(db);
  if (stale > 0) console.log(`[${workerId}] ${stale} trabajos devueltos a la cola`);
  while (!stopping) {
    const job = await claimNextJob(db, workerId);
    if (!job) {
      await new Promise((r) => setTimeout(r, IDLE_POLL_MS));
      continue;
    }
    const started = Date.now();
    try {
      await runJob(job.id, job.type, job.payload);
      await completeJob(db, job.id);
      console.log(
        `[${workerId}] job ${job.id} listo en ${((Date.now() - started) / 1000).toFixed(1)}s`,
      );
    } catch (err) {
      console.error(`[${workerId}] job ${job.id} falló:`, err instanceof Error ? err.message : err);
      await failJob(db, job, err);
    }
  }
  await db.$disconnect();
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    stopping = true;
    console.log(`[${workerId}] parando…`);
  });
}

loop().catch((err) => {
  console.error(err);
  process.exit(1);
});
