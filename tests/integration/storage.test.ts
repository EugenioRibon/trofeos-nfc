import { describe, expect, it } from "vitest";
import { createStorageFromEnv } from "@/lib/storage";

/** Contra el RustFS de docker-compose: comprueba el contrato real de S3. */
describe("almacenamiento S3 (RustFS local)", () => {
  const storage = createStorageFromEnv();
  const key = `tests/storage-${Date.now()}.txt`;

  it("sube, lee con rango, firma URLs y borra", async () => {
    await storage.ensureBucket();
    await storage.ensureCors(["http://localhost:3000"]);
    await storage.putObject(key, Buffer.from("0123456789"), { contentType: "text/plain" });

    const head = await storage.headObject(key);
    expect(head?.contentLength).toBe(10);
    expect(head?.contentType).toBe("text/plain");

    const partial = await storage.getObject(key, { range: "bytes=2-4" });
    const chunks = await partial!.body.toArray();
    expect(Buffer.concat(chunks).toString()).toBe("234");
    expect(partial?.contentRange).toBe("bytes 2-4/10");

    // Subida directa con URL firmada, como haría el navegador
    const uploadKey = `${key}.upload`;
    const target = await storage.createUploadUrl(uploadKey, { contentType: "text/plain" });
    const res = await fetch(target.url, { method: "PUT", headers: target.headers, body: "hola" });
    expect(res.ok).toBe(true);
    expect((await storage.headObject(uploadKey))?.contentLength).toBe(4);

    const downloadUrl = await storage.createDownloadUrl(uploadKey);
    expect(await (await fetch(downloadUrl)).text()).toBe("hola");

    await storage.deleteObjects([key, uploadKey]);
    expect(await storage.headObject(key)).toBeNull();
    expect(await storage.getObject("no-existe")).toBeNull();
  });
});
