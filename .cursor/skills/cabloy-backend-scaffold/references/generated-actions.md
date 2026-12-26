# Generated action follow-up

## Conditional RBAC metadata

For a changed `@Passport.rbac(...)` action, apply the RBAC section of [follow-up checklist](follow-up-checklist.md), including explicit localized controller/action summaries, stable authorization keys and actual server catalog/editor projection. In both Cabloy Basic and Cabloy Start, the application RBAC policy allows `systemAdmin` by default, so ordinary business Resource/Admin/review Actions should use `@Passport.rbac()` rather than hard-coding `@Passport.systemAdmin()`. Reserve `systemAdmin` for genuinely fixed system-level operations. See [Controller Guide](../../../../repo-docs/backend/controller-guide.md#rbac-presentation-metadata) and [Controller AOP Guide](../../../../repo-docs/backend/controller-aop-guide.md#rbac-presentation-metadata).

## Generated CRUD menu and MCP site adaptation

CRUD generation provides an ordinary Admin baseline: generated MCP Actions use `ssrSites: ['basic-siteadmin:admin']` in Basic or `ssrSites: ['start-siteadmin:admin']` in Start, and the full CRUD command generates an ordinary Admin menu. This is a generation-time default: omitted runtime `ssrSites` admits every Site, while `[]` is invalid.

- Resolve audience and target SSR Site from the requirements; ask if unclear instead of inferring from module, suite, flavor or URL.
- Read the actual Site and menu groups. For non-default Sites, adapt the generated menu public package import, Site options type, `site` selector and `group`, plus relevant MCP Action `ssrSites`.
- Both menu `site` and MCP `ssrSites` use SSR Site bean onion names. `/mcp/:ssrSiteId`, OAuth resource bindings and frontend `SITE_ID` use actual simple `siteId` values. Do not derive these from selector suffix, public path or flavor name; no dual-format compatibility.
- Check menu and MCP together; different/multiple Sites require explicit business intent. Site membership does not replace RBAC, instance scope or business authorization. Verify menu placement and MCP membership via the narrowest applicable existing checks.

## Conditional generated MCP description completion

For locale-backed `@Mcp.tool()` descriptions or `TODO(mcp-description)`, complete the MCP section of [follow-up checklist](follow-up-checklist.md) after business implementation and before declaring completion. The generator reminder is not completed documentation. Retain unresolved TODOs and report incomplete semantics.

In Basic and Start, `:tools:crud` dispatches to the active edition's generator, and the edition CRUD generators generate Action-level opt-in by default for `create`, `select`, `group`, `aggregate`, `view`, `update`, `delete`, and `deleteBulk`, without `--mcp`: four reads have `readOnly: true`, four mutations `false`. Verify the active source before relying on another edition's output and check classification against actual behavior. Retain generated metadata for approved Actions by default, but remove it for sensitive, internal, high-risk, irreversible, or unnecessary Actions; custom Actions are not MCP tools by default. Opt-in does not activate an endpoint or grant authority. Apply [Resource action policy](resource-action-policy.md) before completion.
