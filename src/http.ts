import { sha256Hex } from "./snapshot.ts";

/** Strong content ETag. Quoted because that is what HTTP headers require. */
export async function createEtag(body: string): Promise<string> {
  const digest = await sha256Hex(body);
  return `"sha256-${digest.slice(0, 32)}"`;
}

/** Weak comparison as required for If-None-Match. Supports lists and "*". */
export function etagMatches(ifNoneMatch: string | null | undefined, etag: string): boolean {
  if (!ifNoneMatch) return false;
  const opaque = (value: string) => value.trim().replace(/^W\//, "");
  const target = opaque(etag);
  return ifNoneMatch
    .split(",")
    .map((candidate) => candidate.trim())
    .some((candidate) => candidate === "*" || opaque(candidate) === target);
}
