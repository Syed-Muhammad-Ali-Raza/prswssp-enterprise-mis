import { Injectable } from "@nestjs/common";

interface Bucket {
  timestamps: number[];
}

/**
 * In-process sliding-window limiter for authentication endpoints.
 * Single-instance scope is documented in `docs/authentication.md`; a shared
 * store can replace this service without changing call sites.
 */
@Injectable()
export class RateLimitService {
  private readonly buckets = new Map<string, Bucket>();

  consume(key: string, limit: number, windowSeconds: number): boolean {
    const now = Date.now();
    const windowStart = now - windowSeconds * 1000;
    const bucket = this.buckets.get(key) ?? { timestamps: [] };

    bucket.timestamps = bucket.timestamps.filter((timestamp) => timestamp > windowStart);

    if (bucket.timestamps.length >= limit) {
      this.buckets.set(key, bucket);
      return false;
    }

    bucket.timestamps.push(now);
    this.buckets.set(key, bucket);

    // Opportunistic cleanup keeps the map bounded for long-running processes.
    if (this.buckets.size > 10_000) {
      for (const [bucketKey, value] of this.buckets.entries()) {
        if (value.timestamps.every((timestamp) => timestamp <= windowStart)) {
          this.buckets.delete(bucketKey);
        }
      }
    }

    return true;
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }
}
