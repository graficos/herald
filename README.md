# @graficos/herald

Domain-neutral pieces for publishing changes as feeds:

- versioned, content-addressed snapshot envelopes and a small store contract;
- neutral feed item/meta models;
- deterministic RSS 2.0, Atom 1.0 and JSON Feed 1.1 renderers;
- content ETags and `If-None-Match` matching.

It knows nothing about browsers, policies or subscriptions. Domain packages produce items; herald renders and versions them.

## Install

```sh
pnpm add @graficos/herald
```

ESM-only package with TypeScript declarations included. Runtime dependency: `feed`.

```ts
import { renderFeed } from "@graficos/herald";

const { body, contentType } = renderFeed("json", meta, items);
```

## Snapshots

`createSnapshotEnvelope(payload, { schemaVersion, publishedAt })` hashes the canonical payload (publish time excluded), builds a time-sortable key and returns the envelope. `MemorySnapshotStore` implements the `SnapshotStore` contract with dedupe by content hash; durable stores (for example an R2 adapter) implement the same contract.

## Feed text

RSS item text is emitted as CDATA; Atom declares HTML text, so titles/summaries are HTML-escaped for Atom only. JSON Feed 1.1 carries attribution/licence metadata under `_herald.legal`. Output is deterministic for the same input.

## License

Apache-2.0. Data rendered through herald keeps its own licence and attribution.
