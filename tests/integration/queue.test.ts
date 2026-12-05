import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  claimNextJob,
  completeJob,
  enqueueJob,
  failJob,
  JOB_TYPES,
  requeueStaleJobs,
} from "@/lib/queue";
import { resetDatabase } from "../helpers";

describe("cola de trabajos en Postgres", () => {
  beforeEach(resetDatabase);

  it("encola, reclama una sola vez y completa", async () => {
    await enqueueJob(db, JOB_TYPES.PROCESS_MEDIA, { mediaId: "m1" });
    const first = await claimNextJob(db, "w1");
    const second = await claimNextJob(db, "w2");
    expect(first?.status).toBe("RUNNING");
    expect(first?.lockedBy).toBe("w1");
    expect(second).toBeNull();
    await completeJob(db, first!.id);
    expect((await db.job.findUniqueOrThrow({ where: { id: first!.id } })).status).toBe("DONE");
  });

  it("reintenta con espera y falla al agotar intentos", async () => {
    await enqueueJob(db, JOB_TYPES.PROCESS_MEDIA, { mediaId: "m1" }, { maxAttempts: 2 });
    const job1 = await claimNextJob(db, "w1");
    await failJob(db, job1!, new Error("ffmpeg"));
    const afterFirst = await db.job.findUniqueOrThrow({ where: { id: job1!.id } });
    expect(afterFirst.status).toBe("PENDING");
    expect(afterFirst.runAt.getTime()).toBeGreaterThan(Date.now());
    expect(afterFirst.lastError).toBe("ffmpeg");
    // Aún no toca: no se reclama
    expect(await claimNextJob(db, "w1")).toBeNull();

    await db.job.update({ where: { id: job1!.id }, data: { runAt: new Date() } });
    const job2 = await claimNextJob(db, "w1");
    await failJob(db, job2!, new Error("otra vez"));
    expect((await db.job.findUniqueOrThrow({ where: { id: job1!.id } })).status).toBe("FAILED");
  });

  it("devuelve a la cola los trabajos bloqueados por un worker caído", async () => {
    const job = await enqueueJob(db, JOB_TYPES.PROCESS_MEDIA, { mediaId: "m1" });
    await db.job.update({
      where: { id: job.id },
      data: { status: "RUNNING", lockedAt: new Date(Date.now() - 60 * 60_000), lockedBy: "muerto" },
    });
    expect(await requeueStaleJobs(db)).toBe(1);
    expect((await claimNextJob(db, "w1"))?.id).toBe(job.id);
  });
});
