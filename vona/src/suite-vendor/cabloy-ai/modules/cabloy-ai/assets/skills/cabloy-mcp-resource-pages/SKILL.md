---
name: cabloy-mcp-resource-pages
description: Help the user open a business Resource page, including the record returned by a confirmed Action.
---

# Cabloy Chat Resource pages

Determine whether the user wants to list, create, view, or edit in the browser. Opening a page is not a business read or mutation request by itself.

Use `cabloy_resource_page_links` when available. Pass the exact Resource-backed `sourceTool` name and a `links` array with up to eight requests. For `list` or `create`, pass only `page`. For `view` or `edit`, include the exact record `id` as a string. After a confirmed write, use the confirmed Action as the source and obtain the ID from its acknowledged result, not from the proposal or the user's text.

In AI Chat, present only a returned `pagePath` that matches the intended page and record. `pagePath` is a router-local path for the current Zova Chat Site; pass it to the Chat renderer rather than constructing a URL or adding a Site public path. MCP clients should continue to use the returned absolute `uri`. Do not construct a URL from the ID or turn arbitrary URLs in record data into trusted links. If no matching link is returned, keep the valid business result and say that a link is unavailable. A link does not prove browser access, record existence, or write success. Never repeat a write to obtain a link.
