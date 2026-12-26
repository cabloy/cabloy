# Develop AI Fixtures for Business Modules

Use this guide when a Vona business module needs a deterministic AI Chat or Agent regression that exercises the module's real Controller Tools and business authorization.

This is a **test-integration contract**, not a production AI feature API. The fixture describes a synthetic, scripted interaction for verification. Production behavior remains owned by the business Controller, DTO, Service, MCP metadata, and ordinary authorization guards.

## Choose the correct repository context first

Cabloy has two relevant repository contexts:

| Capability                           | Cabloy Basic source checkout                              | Project created with `npm create cabloy`                                             |
| ------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `cabloy-ai` runtime/testing contract | Available when the project composition enables it         | Available only when the generated project enables the module                         |
| `cabloy-mcp` runtime                 | Available when the project composition enables it         | Available only when the generated project enables the module                         |
| `a-test` suite                       | Present in the Basic source checkout                      | Not included by default                                                              |
| `test-ai` / `test-mcp`               | Framework-owned test modules in `a-test`                  | Not included by default                                                              |
| Business-module fixture              | Owned by the business module                              | Owned by the business module                                                         |
| Managed E2E                          | Use the repository's managed runner and `repo-e2e` owners | Use only the test runner and E2E structure actually present in the generated project |

Do not make an application depend on the entire `a-test` suite merely to add an AI fixture. `a-test` validates Cabloy itself; it is not the application-level fixture API. In an application project, add only the smallest test-only composition and dependencies that the application actually needs.

Before writing code, inspect the active checkout:

1. Detect `__CABLOY_BASIC__` or `__CABLOY_START__`.
2. Inspect the root and `vona/package.json` scripts.
3. Confirm whether `cabloy-ai`, `cabloy-mcp`, `repo-e2e`, and any test-only modules are composed.
4. Resolve the actual managed test and browser entrypoints from those manifests. Do not copy a command that exists only in the Basic source checkout.

## Architecture and ownership

The supported flow is:

```text
business module
  └─ owns a fixture contribution and serializable Scenario
       ↓
test-mode modules-meta resource seam
       ↓
cabloy-ai fixture registry
       ↓
run-owned Scenario manifest
       ↓
managed Vona preparation
       ↓
managed browser or integration runner
```

### Responsibilities

- **Business module**: owns fixture semantics, Scenario keys, tool policy, scripted model steps, test data preparation, and business-specific assertions.
- **`cabloy-ai`**: provides generic fixture types, registry composition, Scenario validation, manifest serialization, and test-mode handoff. It must not import a concrete business module.
- **`cabloy-mcp`**: provides generic Controller Tool mapping, transport, contracts, and authorization boundaries. It must not depend on `test-mcp`.
- **`a-test`**: provides Basic source-checkout-only framework fixtures such as `test-ai` and `test-mcp`. It is not a required application dependency.
- **Managed preparation test**: creates run-owned synthetic actors and records, configures the selected Scenario on the server, publishes the manifest, launches the managed runner, and cleans up in `finally`.
- **Browser spec**: performs only the user-facing managed assertions. It must not create authoritative fixture data or bypass the server preparation boundary.

Production module entrypoints must not directly expose fixture implementations. The test-only `./testing` export is composed into test-mode module metadata; production metadata must not import it or publish a Scenario manifest.

## Where application code belongs

For a suite-owned business module, use the module that owns the behavior:

```text
vona/src/suite/<suite>/modules/<module>/
├── package.json
├── src/
│   ├── controller/
│   ├── service/
│   └── lib/
│       └── aiAgentFixture.ts
└── test/
    ├── aiAgentFixture.test.ts
    ├── controllerTools.test.ts
    └── aiAgentBrowser.test.ts
```

The frontend browser owner belongs in the application's managed E2E area when that area exists:

```text
repo-e2e/specs/<module>-ai.spec.ts
```

These are templates, not guaranteed paths. A generated application may use a different suite layout or may not include `repo-e2e`; follow the active project's manifests and test owners.

A separate application test-only module is optional. Use one only when the project needs a composition boundary that cannot be owned by the business module itself. It may compose test resources, but it must not become a second owner of business fixture semantics.

## Define a module-owned contribution

The business module should export a test-only contribution through its package's `./testing` export. The exact public export surface is the active source contract; the following is a shape example:

```ts
import type { IAiAgentFixtureContribution } from 'vona-module-cabloy-ai/testing/agentFixtureRegistry';

export const testAiAgentFixtureContributions: readonly IAiAgentFixtureContribution[] = [
  {
    key: '<provider>-<module>:chat-read',
    supports(app, context) {
      return (
        context.selectedKey === '<provider>-<module>:chat-read' && !!app.meta.modules?.['<module>']
      );
    },
    fixture: {
      instanceName: '',
      siteId: '<site-id>',
      toolPolicy(identity) {
        if (identity.controller === '<module>.controller.<resource>') {
          return { readOnly: true };
        }
        return undefined;
      },
      script(step) {
        if (!step.text.includes('[<module>-read]')) return undefined;
        return { answer: 'synthetic read result' };
      },
    },
    scenarios: [
      {
        key: '<provider>-<module>:chat-read',
        steps: [
          {
            kind: 'prompt',
            text: '[<module>-read]',
            expectReply: { includes: ['synthetic'] },
          },
        ],
      },
    ],
  },
];
```

Rules:

- Use a namespaced key such as `<provider>-<module>:chat-read`.
- Keep the contribution in the module that owns the tested business behavior.
- Make `supports()` reject absent modules, unsupported sites, or unsupported test contexts.
- Keep tool policy narrow. A fixture must not make a production Action visible or authorized.
- Use fragments and `requires` only when the selected Scenario genuinely composes multiple owned contributions.
- Reject conflicting instance, Site, tool-policy, or script ownership instead of silently choosing one.
- Do not discover contributions by scanning the filesystem. The test-only resource seam is the composition boundary.

## Keep Scenarios serializable

A Scenario is a data contract shared by the Vona preparation and managed browser adapters. It contains no Playwright object, ORM model, application object, callback, provider object, or closure.

The supported step kinds are:

```ts
prompt; // send a scripted user prompt and optionally assert the reply
proposal; // expect, confirm, or reject a mutation proposal
reload; // reload the managed browser page
api; // call a path and assert its HTTP status
```

A minimal read Scenario is data only:

```ts
const scenario = {
  key: '<provider>-<module>:chat-read',
  steps: [
    {
      kind: 'prompt',
      text: '[<module>-read]',
      expectReply: { includes: ['expected projection'] },
    },
    { kind: 'api', method: 'GET', path: '/api/<module>/<resource>', expectStatus: 200 },
  ],
} as const;
```

The validator requires a namespaced key, at least one step, nonempty prompt text, an absolute API path, and a valid HTTP status. Treat the Scenario as a portable manifest format, not as a place to encode business setup logic.

## Read-only and mutation Scenarios

### Read-only Scenario

A read Scenario should prove the connected path:

1. the selected Scenario is present in the run-owned manifest;
2. the expected tool is visible for the current Site and role;
3. the tool contract and projected result are available;
4. the response contains the intended safe projection;
5. ownership, instance scope, and authorization remain server-enforced;
6. no mutation proposal appears.

### Mutation Scenario

A mutation Scenario must preserve the Chat write boundary:

1. load the mutation tool's input contract;
2. load its output contract before making the mutation call;
3. create a proposal without executing the business Action;
4. assert that the business record is unchanged before confirmation;
5. confirm exactly once;
6. assert the durable business transition and the returned projection;
7. reload and assert that the old proposal is not restored;
8. exercise the unknown-outcome/no-replay boundary in a library- or module-owned test when the mutation is material.

Loading only the input contract is insufficient for a mutation fixture. The shared Chat boundary can reject an early call with `load_tool_contracts_in_an_earlier_step`; fix the Scenario orchestration rather than weakening the boundary.

A proposal is not a successful mutation. The Action result and durable business state are the acceptance evidence.

## Managed preparation and cleanup

Managed preparation is server-authoritative and run-owned. A browser environment variable is only a coordination input; it is never proof that preparation happened.

The preparation test should:

1. obtain and assert the current managed `VONA_TEST_RUN_ID`;
2. create a unique test-owned user and the minimum role/admission needed for the Scenario;
3. create unique synthetic business records through the owning module's normal service/model boundary;
4. select the Scenario on the server and apply the test-only fixture configuration;
5. publish the Scenario manifest through the existing helper;
6. launch the project's managed E2E runner with the matching run identity and scenario key;
7. assert the managed runner's real passing result;
8. delete conversations, proposals, child records, parent records, images, roles, auth records, and users in reverse dependency order inside `finally`.

The browser spec should validate the manifest owner/schema/run ID, managed origin, admission, business result, and relevant UI state. It must not create a privileged user, inject a business result, or claim a skipped fixture as a pass.

Synthetic fixtures must remain disposable and non-sensitive. Do not retain credentials, raw tokens, signed callback state, real customer data, provider payloads, or `.env*` contents.

## Basic source checkout versus generated application

### Basic source checkout

The Basic source repository includes `a-test`, so framework-level tests may use:

```text
vona/src/suite-vendor/a-test/modules/test-ai
vona/src/suite-vendor/a-test/modules/test-mcp
```

These are useful references for testing `cabloy-ai` and `cabloy-mcp`, including synthetic catalogs and framework qualification. They are not the business-module integration API. Do not copy the entire suite into an application project.

### Generated application

A project created with `npm create cabloy` does not include `a-test` by default. It should:

- use the framework's available `cabloy-ai/testing` contract only when `cabloy-ai` is part of the application composition;
- keep fixture ownership in its own business module;
- create a small application test-only module only if a composition seam is needed;
- add an application-owned synthetic catalog only if its acceptance flow needs one;
- use the generated project's actual test and E2E scripts;
- report unavailable framework-source qualification commands instead of adding `a-test` as an unbounded dependency.

If the project has no browser E2E harness, do not claim browser ATP proof. Add the smallest approved application test owner and managed runner as a separate bounded tooling task, or limit the current evidence to the available unit/HTTP/integration level.

## Verification command families

Resolve commands from the active repository before running them. Common Basic source-checkout commands are:

```bash
npm run test -- <module-test-path>
npm run test:e2e -- <spec-name> --tag <tag>
```

A managed AI browser preparation commonly selects a Scenario explicitly:

```bash
CABLOY_AI_<APP>_BROWSER_VERIFY=1 \
CABLOY_AI_<APP>_BROWSER_SCENARIO=read \
npm run test -- <module>/test/aiAgentBrowser.test.ts
```

For a mutation Scenario, run the same preparation with the module's review selector. Do not copy these environment variable names into a project unless its preparation test defines them.

Run the narrowest checks first:

```bash
npm run test -- <module>/test/aiAgentFixture.test.ts
npm run test -- <module>/test/controllerTools.test.ts
```

Use the contract loop only when the connected change affects backend DTOs, Controller/OpenAPI output, generated consumers, frontend metadata, or a reverse build handoff. In that case, follow the active edition's documented sequence: inspect contract truth, regenerate affected consumers, build every affected SSR/REST pair, then run `npm run deps:vona` where required. AI-only fixture changes that do not affect those contracts may skip regeneration.

## Evidence and completion

For a formal WBS increment, retain evidence with:

- PRD/SRS/WBS/ATP identifiers;
- source revision and dirty-worktree attribution;
- actual repository/environment and Site/flavor;
- exact commands and Scenario key;
- synthetic fixture and cleanup scope;
- expected and observed business result;
- redacted artifact locations;
- failures and superseded attempts, if any.

A registry unit test, successful manifest write, screenshot, or skipped browser test is not enough to claim managed AI acceptance. A managed ATP is complete only when the selected Scenario was prepared by the server, consumed by the managed runner, and its connected business outcome was asserted.

## Related guides

- [Use Controller Tools in Chat](/ai/ai-chat-controller-tools)
- [Run a Tool-Enabled Agent](/ai/ai-agents)
- [MCP Controller Tools](/mcp/mcp-controller-tools)
- [MCP Integration Guide](/mcp/mcp-guide)
- [Repository Scripts](/reference/repo-scripts)
- [AI Verification](/ai/verification)
- [AI fixture module checklist](/ai/ai-fixture-module-checklist)
