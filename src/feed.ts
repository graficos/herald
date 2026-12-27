import { Feed } from "feed";
import type { FeedFormat, FeedItem, FeedMeta, RenderedFeed } from "./types.ts";

const CONTENT_TYPES: Record<FeedFormat, string> = {
  rss: "application/rss+xml; charset=utf-8",
  atom: "application/atom+xml; charset=utf-8",
  json: "application/feed+json; charset=utf-8",
};

export function feedContentType(format: FeedFormat): string {
  return CONTENT_TYPES[format];
}

function requireText(value: string | undefined, field: string): string {
  if (typeof value !== "string" || value.trim() === "") throw new TypeError(`${field} is required`);
  return value;
}

function parseDate(value: string | undefined, field: string): Date | undefined {
  if (value === undefined) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new RangeError(`${field} must be an ISO date`);
  return date;
}

function legalLine(meta: FeedMeta): string | undefined {
  const parts = [
    meta.copyright,
    meta.attribution,
    meta.license
      ? `${meta.license}${meta.licenseUrl ? ` (${meta.licenseUrl})` : ""}`
      : meta.licenseUrl,
  ].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(" — ") : undefined;
}

function normalize(meta: FeedMeta, items: FeedItem[]) {
  requireText(meta.title, "meta.title");
  requireText(meta.homeUrl, "meta.homeUrl");
  requireText(meta.feedUrl, "meta.feedUrl");
  const normalizedItems = items.map((item, index) => ({
    ...item,
    id: requireText(item.id, `items[${index}].id`),
    title: requireText(item.title, `items[${index}].title`),
    url: requireText(item.url, `items[${index}].url`),
    publishedAt: requireText(item.publishedAt, `items[${index}].publishedAt`),
    published: parseDate(item.publishedAt, `items[${index}].publishedAt`)!,
    updated: parseDate(item.updatedAt, `items[${index}].updatedAt`),
  }));
  const latest = normalizedItems.reduce<Date | undefined>(
    (max, item) => {
      const date = item.updated ?? item.published;
      return !max || date > max ? date : max;
    },
    parseDate(meta.updatedAt, "meta.updatedAt"),
  );
  return { items: normalizedItems, updated: latest ?? new Date(0) };
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function jsonFeed(meta: FeedMeta, items: ReturnType<typeof normalize>["items"]): string {
  const legal = {
    copyright: meta.copyright,
    attribution: meta.attribution,
    license: meta.license,
    licenseUrl: meta.licenseUrl,
  };
  const hasLegal = Object.values(legal).some(Boolean);
  const document = {
    version: "https://jsonfeed.org/version/1.1",
    title: meta.title,
    home_page_url: meta.homeUrl,
    feed_url: meta.feedUrl,
    ...(meta.description ? { description: meta.description } : {}),
    ...(meta.language ? { language: meta.language } : {}),
    ...(meta.authors?.length
      ? {
          authors: meta.authors.map(({ name, url }) => ({
            ...(name ? { name } : {}),
            ...(url ? { url } : {}),
          })),
        }
      : {}),
    items: items.map((item) => ({
      id: item.id,
      url: item.url,
      title: item.title,
      ...(item.summary ? { summary: item.summary } : {}),
      ...(item.content ? { content_text: item.content } : {}),
      date_published: item.published.toISOString(),
      ...(item.updated ? { date_modified: item.updated.toISOString() } : {}),
      ...(item.tags?.length ? { tags: item.tags } : {}),
      ...(item.data || hasLegal
        ? { _herald: { ...(hasLegal ? { legal } : {}), ...(item.data ? { data: item.data } : {}) } }
        : {}),
    })),
    ...(hasLegal ? { _herald: { legal } } : {}),
  };
  return `${JSON.stringify(document, null, 2)}\n`;
}

function xmlFeed(
  format: "rss" | "atom",
  meta: FeedMeta,
  items: ReturnType<typeof normalize>["items"],
  updated: Date,
): string {
  const feed = new Feed({
    title: meta.title,
    id: meta.id ?? meta.feedUrl,
    link: meta.homeUrl,
    description: meta.description,
    language: meta.language,
    copyright: legalLine(meta),
    updated,
    generator: "herald",
    feedLinks: { [format]: meta.feedUrl },
    ...(meta.authors?.length
      ? {
          author: {
            name: meta.authors[0]?.name,
            email: meta.authors[0]?.email,
            link: meta.authors[0]?.url,
          },
        }
      : {}),
  });
  // RSS puts item text in CDATA; Atom declares it as HTML. Escape only the Atom copy.
  const text = format === "atom" ? escapeHtml : (value: string) => value;
  const atomId = (id: string) => {
    try {
      return new URL(id).toString();
    } catch {
      return `urn:herald:${encodeURIComponent(id)}`;
    }
  };
  for (const item of items) {
    feed.addItem({
      id: format === "atom" ? atomId(item.id) : item.id,
      guid: item.id,
      title: text(item.title),
      link: item.url,
      date: item.updated ?? item.published,
      published: item.published,
      description: item.summary ? text(item.summary) : undefined,
      content: item.content ? text(item.content) : undefined,
      ...(item.tags?.length ? { category: item.tags.map((name) => ({ name })) } : {}),
    });
  }
  return format === "rss" ? feed.rss2() : feed.atom1();
}

/** Render one feed from neutral metadata and items. Output is deterministic for the same input. */
export function renderFeed(format: FeedFormat, meta: FeedMeta, items: FeedItem[]): RenderedFeed {
  if (!(format in CONTENT_TYPES)) throw new TypeError(`Unsupported feed format: ${String(format)}`);
  const { items: normalized, updated } = normalize(meta, items);
  const body =
    format === "json" ? jsonFeed(meta, normalized) : xmlFeed(format, meta, normalized, updated);
  return { body, contentType: feedContentType(format) };
}
