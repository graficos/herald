export type FeedFormat = "rss" | "atom" | "json";

export interface FeedAuthor {
  name?: string;
  email?: string;
  url?: string;
}

export interface FeedMeta {
  title: string;
  description?: string;
  homeUrl: string;
  feedUrl: string;
  id?: string;
  language?: string;
  copyright?: string;
  attribution?: string;
  license?: string;
  licenseUrl?: string;
  updatedAt?: string;
  authors?: FeedAuthor[];
}

export interface FeedItem {
  id: string;
  title: string;
  url: string;
  publishedAt: string;
  summary?: string;
  content?: string;
  updatedAt?: string;
  tags?: string[];
  data?: Record<string, unknown>;
}

export interface RenderedFeed {
  body: string;
  contentType: string;
}

export interface SnapshotRef {
  /** Store key. Sortable by publish time. */
  key: string;
  /** SHA-256 of the canonical { schemaVersion, payload }. */
  contentHash: string;
  publishedAt: string;
  schemaVersion: number;
}

export interface SnapshotEnvelope<T = unknown> extends SnapshotRef {
  payload: T;
}

export interface SnapshotStore<T = unknown> {
  list(): Promise<SnapshotRef[]>;
  get(ref: SnapshotRef): Promise<SnapshotEnvelope<T> | null>;
  put(
    payload: T,
    options: { publishedAt: string; schemaVersion: number },
  ): Promise<{ ref: SnapshotRef; created: boolean }>;
}
