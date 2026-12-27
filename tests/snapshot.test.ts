import { expect, test } from "vite-plus/test";
import {
  canonicalJson,
  createEtag,
  createSnapshotEnvelope,
  etagMatches,
  MemorySnapshotStore,
  snapshotKey,
} from "../src/index.ts";

test("canonicalJson ignores key order and undefined properties", () => {
  expect(canonicalJson({ b: 1, a: { d: 2, c: [3, undefined] } })).toBe(
    '{"a":{"c":[3,null],"d":2},"b":1}',
  );
  expect(canonicalJson({ a: 1, b: undefined })).toBe('{"a":1}');
});

test("content hash identifies payload content, not publish time", async () => {
  const early = await createSnapshotEnvelope(
    { b: 2, a: 1 },
    { schemaVersion: 1, publishedAt: "2026-12-01T00:00:00Z" },
  );
  const late = await createSnapshotEnvelope(
    { a: 1, b: 2 },
    { schemaVersion: 1, publishedAt: "2026-12-27T00:00:00Z" },
  );
  expect(early.contentHash).toBe(late.contentHash);
  expect(early.key).not.toBe(late.key);
  expect(early.key.startsWith("snapshots/v1/20261201-000000000Z-")).toBe(true);
  expect(snapshotKey("2026-12-27T13:45:01.250Z", "abc", 1)).toBe(
    "snapshots/v1/20261227-134501250Z-abc.json",
  );
});

test("memory store dedupes content and lists snapshots by publish time", async () => {
  const store = new MemorySnapshotStore<{ value: number }>();
  const first = await store.put(
    { value: 1 },
    { schemaVersion: 1, publishedAt: "2026-12-01T00:00:00Z" },
  );
  const duplicate = await store.put(
    { value: 1 },
    { schemaVersion: 1, publishedAt: "2026-12-02T00:00:00Z" },
  );
  const second = await store.put(
    { value: 2 },
    { schemaVersion: 1, publishedAt: "2026-12-03T00:00:00Z" },
  );

  expect(first.created).toBe(true);
  expect(duplicate.created).toBe(false);
  expect(duplicate.ref.key).toBe(first.ref.key);
  expect(second.created).toBe(true);
  const refs = await store.list();
  expect(refs.map((ref) => ref.publishedAt)).toEqual([
    "2026-12-01T00:00:00.000Z",
    "2026-12-03T00:00:00.000Z",
  ]);
  expect((await store.get(second.ref))?.payload).toEqual({ value: 2 });
  expect(await store.get({ ...second.ref, key: "missing" })).toBeNull();
});

test("ETags are strong, deterministic and compare weakly", async () => {
  const etag = await createEtag("hello");
  expect(etag).toMatch(/^"sha256-[0-9a-f]{32}"$/);
  expect(etag).toBe(await createEtag("hello"));
  expect(etag).not.toBe(await createEtag("hello!"));
  expect(etagMatches(etag, etag)).toBe(true);
  expect(etagMatches(`"other", W/${etag}`, etag)).toBe(true);
  expect(etagMatches("*", etag)).toBe(true);
  expect(etagMatches('"other"', etag)).toBe(false);
  expect(etagMatches(undefined, etag)).toBe(false);
});
