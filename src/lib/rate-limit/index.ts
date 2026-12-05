/**
 * Límite de peticiones por clave (p. ej. IP). Interfaz propia; la
 * implementación en memoria sirve para una sola instancia. En producción con
 * varias instancias se implementa la misma interfaz sobre Redis o similar.
 */
export interface RateLimiter {
  /** Devuelve true si la petición se admite, false si supera el límite. */
  allow(key: string): boolean;
}

interface Bucket {
  count: number;
  windowStart: number;
}

export class MemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private lastSweep = Date.now();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = () => Date.now(),
  ) {}

  allow(key: string): boolean {
    const current = this.now();
    this.sweep(current);
    const bucket = this.buckets.get(key);
    if (!bucket || current - bucket.windowStart >= this.windowMs) {
      this.buckets.set(key, { count: 1, windowStart: current });
      return true;
    }
    bucket.count += 1;
    return bucket.count <= this.limit;
  }

  private sweep(current: number): void {
    // Limpieza perezosa para que el mapa no crezca sin límite.
    if (current - this.lastSweep < this.windowMs) return;
    this.lastSweep = current;
    for (const [key, bucket] of this.buckets) {
      if (current - bucket.windowStart >= this.windowMs) this.buckets.delete(key);
    }
  }
}

const globalForLimiter = globalThis as unknown as { opensLimiter?: RateLimiter };

export function getOpensRateLimiter(limitPerMinute: number): RateLimiter {
  if (!globalForLimiter.opensLimiter) {
    globalForLimiter.opensLimiter = new MemoryRateLimiter(limitPerMinute, 60_000);
  }
  return globalForLimiter.opensLimiter;
}
