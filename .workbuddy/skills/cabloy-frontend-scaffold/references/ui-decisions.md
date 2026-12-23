# UI decisions

## Form layout

Inspect generated baseline, operation-specific schema/DTO, nearby forms, active edition/UI adapter, field relationships and user workflow. Proceed autonomously if evidence establishes purpose and relationships: no explicit layout for short conventional forms, flow for compact filters, Grid for responsive related fields, group for one meaningful boundary, tabs for genuinely independent domains/workflows. State consequential assumptions.

Ask one focused business question only if the layout encodes unresolved semantics or authority (independent areas versus one workflow, audience priority, compact filter versus full entry, staged responsibilities). Do not ask merely because multiple visual arrangements are valid. See [Form Layout Guide](../../../../repo-docs/frontend/form-layout-guide.md).

For managed images, match generated field metadata to registered edition-specific form/table-cell keys; use resolved image relation for editable preview, readonly view and list thumbnail. See [Image Workflow](../../../../repo-docs/fullstack/image-workflow.md#add-a-business-image-field).

## Component and interaction

Review props, `v-model`, generics, wrapper usage, style/theme/icons and controllerRef implications as applicable. Prefer `ZButton` for standalone actions including existing menu actions; keep links for navigation, and use lower-level behavior/native buttons only for a defined need. Return or await the complete async `onPerform`; use `mutateAsync()` when the button owns error feedback. Choose one error presentation owner, do not mirror the same loading/disabled lifecycle, and preserve broader shared/form lifecycle ownership. See [Behavior Guide](../../../../repo-docs/frontend/behavior-guide.md#perform-a-standalone-asynchronous-button-action).

For row actions with business input, prefer a compact trigger and focused dialog unless deliberate inline editing is intended. Follow the [TableCell dialog pattern](../../../../repo-docs/frontend/table-cell-cookbook.md#collect-input-for-a-business-row-action-in-a-dialog) for schema-backed forms, existing mutation owner, success-only closure, failure input retention and dialog-scoped E2E.

## SSR theme

Detect edition and UI library; verify the actual theme handler/client boot path. Without cookie-backed Web theme resolution, server `$theme.dark`, `$theme.darkMode` and `$token` are not final browser truth. Keep theme-sensitive SSR branching hydration-tolerant, and theme finalization in the handler/client boot rather than page copies. Verify server handoff and client hydration. See [Theme Guide](../../../../repo-docs/frontend/theme-guide.md).
