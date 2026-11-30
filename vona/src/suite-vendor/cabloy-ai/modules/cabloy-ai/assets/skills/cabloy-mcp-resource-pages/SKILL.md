---
name: cabloy-mcp-resource-pages
description: Return authorized clickable Resource page links in Chat. Include a detail link when a successful read resolves the record the user wants to inspect, or when a confirmed create returns a record ID, even if the user did not ask for a link.
---

# Cabloy Chat Resource pages

## Choose a page from the user's intent

- **`view`:** open a specific record for inspection or review. By default, include this link when a successful read answers a record-level request and resolves one record or a small, explicitly selected set with stable IDs. Also include it after an acknowledged Resource create that returns a stable new-record ID. Do not wait for the user to ask for the link.
- **`edit`:** open a specific record only when the user explicitly wants to continue editing it in the browser. Do not infer `edit` from a completed write. Ordinary updates get no default handoff; use `view` for an explicit review request or `edit` for explicit continued editing.
- **`list`:** open the collection page only for explicit browser navigation, not when the user asks Chat for a list, count, or report.
- **`create`:** open a blank form only when the user wants to create the record in the browser. Do not substitute a form link for a request to perform an Action.

An explicit no-link or data-only request overrides these defaults. A generic list that happens to contain one row is still a list. Don't request automatic links for field-only answers, reports or aggregates, incidental related rows, ambiguous or empty results, missing stable IDs, or reads performed only as internal prerequisites.

## Resolve and present authorized links

Use `cabloy_resource_page_links` when available. For a record read, pass the exact Action that produced the record as `sourceTool`; for an acknowledged write, use the exact confirmed Action and its returned record ID, not the proposal or an upload receipt. For a pure navigation request, use the exact current visible source for the intended Resource and an already established identity for `view` or `edit`. Ask if the target is ambiguous; do not call a business Action unnecessarily just to open a page. Let the helper validate Resource binding and target permission independently. Do not guess from tool-name suffixes.

Send a `links` array with at most eight requests for that source. For `list` or `create`, pass only `page`. For `view` or `edit`, include the exact stable record `id` as a string without losing precision. Ask the user to narrow a larger selection rather than silently omitting records or requesting an unbounded series of links.

Present only matching returned `pagePath` values as Markdown links with labels in the user's language. A `pagePath` is router-local to the current Chat Site: do not add the Site prefix, rewrite the path, construct a URL from an ID, or present an arbitrary URL in record data as a Resource link. If only some links are returned, use only the matching authorized subset. If none are available, keep the valid business result and explain the navigation limitation when relevant. Do not repeat a read or write to get a link. A link does not grant browser access or prove record existence, verification, or write success.
