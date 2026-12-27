import type { SnapshotEnvelope, SnapshotRef, SnapshotStore } from "./types.ts";

const encoder = new TextEncoder();

/** Stable JSON for hashing: object keys sorted, undefined properties omitted. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value))
    return `[${value.map((entry) => canonicalJson(entry === undefined ? null : entry)).join(",")}]`;
  const object = value as Record<string, unknown>;
  const keys = Object.keys(object)
    .filter((key) => object[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJson(object[key])}`).join(",")}}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(input));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function snapshotKey(publishedAt: string, contentHash: string, schemaVersion = 1): string {
  const stamp = new Date(publishedAt).toISOString().replace(/[-:.]/g, "").replace("T", "-");
  return `snapshots/v${schemaVersion}/${stamp}-${contentHash}.json`;
}

export async function createSnapshotEnvelope<T>(
  payload: T,
  options: { publishedAt: string; schemaVersion: number },
): Promise<SnapshotEnvelope<T>> {
  if (Number.isNaN(Date.parse(options.publishedAt)))
    throw new RangeError("publishedAt must be an ISO date");
  if (!Number.isInteger(options.schemaVersion) || options.schemaVersion < 1) {
    throw new RangeError("schemaVersion must be a positive integer");
  }
  const contentHash = await sha256Hex(
    canonicalJson({ schemaVersion: options.schemaVersion, payload }),
  );
  const publishedAt = new Date(options.publishedAt).toISOString();
  return {
    key: snapshotKey(publishedAt, contentHash, options.schemaVersion),
    contentHash,
    publishedAt,
    schemaVersion: options.schemaVersion,
    payload,
  };
}

function refOf(envelope: SnapshotEnvelope): SnapshotRef {
  const { key, contentHash, publishedAt, schemaVersion } = envelope;
  return { key, contentHash, publishedAt, schemaVersion };
}

/** In-memory store with the same semantics as durable stores. Useful for tests and local demos. */
export class MemorySnapshotStore<T = unknown> implements SnapshotStore<T> {
  readonly #items = new Map<string, SnapshotEnvelope<T>>();

  async put(
    payload: T,
    options: { publishedAt: string; schemaVersion: number },
  ): Promise<{ ref: SnapshotRef; created: boolean }> {
    const envelope = await createSnapshotEnvelope(payload, options);
    const existing = [...this.#items.values()].find(
      (item) => item.contentHash === envelope.contentHash,
    );
    if (existing) return { ref: refOf(existing), created: false };
    this.#items.set(envelope.key, envelope);
    return { ref: refOf(envelope), created: true };
  }

  async list(): Promise<SnapshotRef[]> {
    return [...this.#items.values()].sort((a, b) => a.key.localeCompare(b.key)).map(refOf);
  }

  async get(ref: SnapshotRef): Promise<SnapshotEnvelope<T> | null> {
    return this.#items.get(ref.key) ?? null;
  }
}
