# Forward generation (Mode A)

Inspect controller signatures, DTOs, entity metadata, validation and inferred DTO generation. Correct backend truth first and verify emitted OpenAPI before changing generated consumers.

Before invoking a generator, [resolve the actual consumer module and its operation ownership](../../../../repo-docs/fullstack/contract-loop-playbook.md#stage-3-module-ownership-and-generation). If a required Zova module is missing, record the blocker and hand off its creation within the approved scope; if no Zova consumer is affected, retain producer proof only. Neither is a successful consumer sync.

Default to managed isolated generation for an existing affected consumer, even when dev Swagger is reachable:

```bash
npm run contract:generate:isolated -- <module-name>
```

- Detect edition/version for paths and follow-up builds, not to change this default. If the entrypoint is unavailable, inspect the active manifest and resolver and establish an explicit source-confirmed alternative.
- Initialize configuration with `npm run zova :openapi:config <module-name>` when needed. Constrain `operations.match` to intended operations, including both audiences where applicable.
- Check effective source precedence: child-scoped `OPENAPI_SOURCE_URL` supplies the project default, but explicit module sources and project `modules` overrides retain precedence. Align conflicting sources deliberately. Never edit environment files or SDK runtime API targets to inject the temporary port.
- Coordinate shared SDK/schema/metadata writes. Isolated services and claim-backed resources do not isolate generated source. Serialize generation, inspect outputs and do not assume automatic rollback. Successful runs clean owned resources after shutdown; failures retain evidence and must not silently fall back to dev Swagger.
- Use `npm run zova :openapi:generate <module-name>` only for a deliberate exception, such as explicit user request or an external/dev contract source requirement. Record the reason and verify effective source and availability; reachability alone is insufficient.

See [OpenAPI SDK Guide](../../../../repo-docs/frontend/openapi-sdk-guide.md) and [Contract Loop Playbook](../../../../repo-docs/fullstack/contract-loop-playbook.md#forward-chain-playbook). Verify the affected generated consumer through its normal entrypoint. For forms and model state, read [consumer alignment](consumer-alignment.md).
