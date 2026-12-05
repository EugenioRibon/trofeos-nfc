import { randomUUID } from "node:crypto";
import type { Prisma, Job } from "@/generated/prisma/client";
import type { PrismaClient } from "@/lib/db";

/**
 * Cola de trabajos sobre Postgres. Un worker toma trabajos con
 * SELECT ... FOR UPDATE SKIP LOCKED, así varios workers no se pisan.
 * En producción puede sustituirse por una cola gestionada implementando
 * las mismas funciones.
 */

export const JOB_TYPES = {
  PROCESS_MEDIA: "process_media",
} as const;

export type JobType = (typeof JOB_TYPES)[keyof typeof JOB_TYPES];

export interface ProcessMediaPayload {
  mediaId: string;
}

const STALE_LOCK_MINUTES = 30;

export async function enqueueJob(
  db: PrismaClient,
  type: JobType,
  payload: ProcessMediaPayload,
  opts: { runAt?: Date; maxAttempts?: number } = {},
): Promise<Job> {
  return db.job.create({
    data: {
      type,
      payload: payload as unknown as Prisma.InputJsonValue,
      runAt: opts.runAt ?? new Date(),
      maxAttempts: opts.maxAttempts ?? 3,
    },
  });
}

/** Reclama el siguiente trabajo pendiente, o null si no hay ninguno. */
export async function claimNextJob(db: PrismaClient, workerId: string): Promise<Job | null> {
  const rows = await db.$queryRaw<Job[]>`
    UPDATE "Job"
    SET "status" = 'RUNNING',
        "lockedAt" = NOW(),
        "lockedBy" = ${workerId},
        "attempts" = "attempts" + 1,
        "updatedAt" = NOW()
    WHERE "id" = (
      SELECT "id" FROM "Job"
      WHERE "status" = 'PENDING' AND "runAt" <= NOW()
      ORDER BY "runAt" ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    )
    RETURNING *
  `;
  return rows[0] ?? null;
}

export async function completeJob(db: PrismaClient, jobId: string): Promise<void> {
  await db.job.update({
    where: { id: jobId },
    data: { status: "DONE", lockedAt: null, lockedBy: null, lastError: null },
  });
}

/** Marca el fallo; reintenta con espera creciente hasta agotar los intentos. */
export async function failJob(db: PrismaClient, job: Job, error: unknown): Promise<void> {
  const message = error instanceof Error ? error.message : String(error);
  const exhausted = job.attempts >= job.maxAttempts;
  const backoffMs = Math.min(60_000 * 2 ** (job.attempts - 1), 15 * 60_000);
  await db.job.update({
    where: { id: job.id },
    data: {
      status: exhausted ? "FAILED" : "PENDING",
      runAt: exhausted ? job.runAt : new Date(Date.now() + backoffMs),
      lockedAt: null,
      lockedBy: null,
      lastError: message.slice(0, 2000),
    },
  });
}

/** Devuelve a la cola los trabajos cuyo worker murió a mitad. */
export async function requeueStaleJobs(db: PrismaClient): Promise<number> {
  const threshold = new Date(Date.now() - STALE_LOCK_MINUTES * 60_000);
  const result = await db.job.updateMany({
    where: { status: "RUNNING", lockedAt: { lt: threshold } },
    data: { status: "PENDING", lockedAt: null, lockedBy: null },
  });
  return result.count;
}

export function newWorkerId(): string {
  return `worker-${randomUUID().slice(0, 8)}`;
}
