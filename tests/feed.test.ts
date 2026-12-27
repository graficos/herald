import { expect, test } from "vite-plus/test";
import { feedContentType, renderFeed } from "../src/feed.ts";
import type { FeedItem, FeedMeta } from "../src/types.ts";

const meta: FeedMeta = {
  title: "Herald test feed",
  description: "Changes worth knowing about",
  homeUrl: "https://example.test/",
  feedUrl: "https://example.test/feed?format=rss",
  language: "en",
  copyright: "Example data",
  attribution: "Data by Example (https://example.test/data)",
  license: "CC-BY-4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
};

const items: FeedItem[] = [
  {
    id: "evt-2",
    title: "Feature <dialog> is ready",
    url: "https://example.test/features/dialog",
    publishedAt: "2026-12-20T10:00:00.000Z",
    summary: "A & B < C",
    tags: ["css", "ready"],
    data: { coverage: 95.5 },
  },
  {
    id: "evt-1",
    title: "Older event",
    url: "https://example.test/features/older",
    publishedAt: "2026-12-01T08:30:00.000Z",
  },
];

test("exposes the three feed content types", () => {
  expect(feedContentType("rss")).toBe("application/rss+xml; charset=utf-8");
  expect(feedContentType("atom")).toBe("application/atom+xml; charset=utf-8");
  expect(feedContentType("json")).toBe("application/feed+json; charset=utf-8");
});

test("renders deterministic RSS with raw text in CDATA and legal attribution", () => {
  const first = renderFeed("rss", meta, items);
  const second = renderFeed("rss", meta, items);
  expect(first.body).toBe(second.body);
  expect(first.contentType).toBe("application/rss+xml; charset=utf-8");
  expect(first.body).toContain("<rss");
  expect(first.body).toContain("<![CDATA[Feature <dialog> is ready]]>");
  expect(first.body).toContain("<![CDATA[A & B < C]]>");
  expect(first.body).toContain("<copyright>");
  expect(first.body).toContain("Data by Example");
  expect(first.body).toContain("CC-BY-4.0");
  expect(first.body).toContain('<guid isPermaLink="false">evt-2</guid>');
});

test("renders Atom with HTML-escaped item text and rights", () => {
  const { body, contentType } = renderFeed("atom", meta, items);
  expect(contentType).toBe("application/atom+xml; charset=utf-8");
  expect(body).toContain("<feed");
  expect(body).toContain("&lt;dialog&gt;");
  expect(body).not.toContain("<![CDATA[Feature <dialog>");
  expect(body).toContain("A &amp; B &lt; C");
  expect(body).toContain("<rights>");
  expect(body).toContain("Data by Example");
  expect(body).toContain("<updated>2026-12-20T10:00:00.000Z</updated>");
  expect(body).toContain("<id>urn:herald:evt-2</id>");
});

test("renders JSON Feed 1.1 with legal metadata and item data", () => {
  const { body, contentType } = renderFeed("json", meta, items);
  expect(contentType).toBe("application/feed+json; charset=utf-8");
  const feed = JSON.parse(body);
  expect(feed.version).toBe("https://jsonfeed.org/version/1.1");
  expect(feed.title).toBe(meta.title);
  expect(feed.home_page_url).toBe(meta.homeUrl);
  expect(feed.feed_url).toBe(meta.feedUrl);
  expect(feed.items).toHaveLength(2);
  expect(feed.items[0]).toMatchObject({
    id: "evt-2",
    title: "Feature <dialog> is ready",
    summary: "A & B < C",
    date_published: "2026-12-20T10:00:00.000Z",
    tags: ["css", "ready"],
  });
  expect(feed.items[0]._herald.data.coverage).toBe(95.5);
  expect(feed._herald.legal.attribution).toBe(meta.attribution);
  expect(feed._herald.legal.license).toBe("CC-BY-4.0");
  expect(JSON.parse(renderFeed("json", meta, items).body)).toEqual(feed);
});

test("uses item dates when meta.updatedAt is omitted and rejects invalid input", () => {
  const { body } = renderFeed("atom", meta, items);
  expect(body).toContain("<updated>2026-12-20T10:00:00.000Z</updated>");
  expect(() => renderFeed("rss", { ...meta, title: " " }, items)).toThrow("meta.title is required");
  expect(() => renderFeed("rss", meta, [{ ...items[0]!, publishedAt: "not-a-date" }])).toThrow(
    "ISO date",
  );
  expect(() => renderFeed("xml" as never, meta, items)).toThrow("Unsupported feed format");
});
