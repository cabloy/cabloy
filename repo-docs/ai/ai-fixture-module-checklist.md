# AI Fixture Module Checklist

Use this checklist when a business module adds or changes an AI Chat/Agent fixture. It assumes the module's real Controller Actions and authorization already exist.

## Context and ownership

- [ ] I detected the active Cabloy edition and inspected the current repository scripts.
- [ ] I confirmed whether this is the Cabloy Basic source checkout or an application created with `npm create cabloy`.
- [ ] I did not assume that `a-test`, `test-ai`, or `test-mcp` exists in a generated application.
- [ ] The fixture is owned by the business module whose behavior it tests.
- [ ] `cabloy-ai` does not import the business module.
- [ ] `cabloy-mcp` does not depend on a test fixture module.
- [ ] Production module metadata and entrypoints do not expose fixture implementations.
- [ ] Fixture composition uses the test-only module resource seam; it does not scan the filesystem.

## Contribution and Scenario

- [ ] The contribution key is namespaced, for example `<provider>-<module>:chat-read`.
- [ ] `supports()` requires the owning module and the intended test context/Site.
- [ ] Tool policy is narrow and does not grant runtime authorization.
- [ ] The Scenario is JSON-serializable data only.
- [ ] The Scenario contains no Playwright, ORM, application, provider, callback, or closure.
- [ ] The Scenario key matches the selected fixture key.
- [ ] API paths are absolute and expected statuses are explicit.
- [ ] The module has a focused Scenario/fixture contract test.

## Read-only Scenario

- [ ] The expected tool is visible for the intended Site and role.
- [ ] The input/output contract and safe projection are asserted.
- [ ] Ownership, instance scope, and native authorization are exercised.
- [ ] No mutation proposal is shown or executed.

## Mutation Scenario

- [ ] The mutation input contract is loaded before the write call.
- [ ] The mutation output contract is also loaded before the write call.
- [ ] A proposal is visible before confirmation.
- [ ] The business record remains unchanged before confirmation.
- [ ] Exactly one confirmation dispatches the business Action.
- [ ] The durable business transition is asserted after confirmation.
- [ ] Reload does not restore the old proposal or show a stale error.
- [ ] Unknown outcome is persisted and repeated confirmation does not replay the Action.

## Managed preparation

- [ ] Preparation obtains and validates the current managed `VONA_TEST_RUN_ID`.
- [ ] Users, roles, auth records, and business records are unique and test-owned.
- [ ] Server-side fixture selection and Scenario manifest publication are authoritative.
- [ ] The browser runner receives the matching run identity and Scenario key.
- [ ] The browser spec validates manifest ownership/schema/run ID and the managed origin.
- [ ] The browser spec does not create privileged data or bypass server preparation.
- [ ] All owned conversations, proposals, child records, parent records, images, roles, auth records, and users are removed in `finally`.
- [ ] No credentials, raw tokens, provider payloads, real customer data, or `.env*` contents are retained.

## Contract and verification

- [ ] I ran the narrowest fixture and Controller Tool tests first.
- [ ] I decided whether the change is contract-sensitive before running regeneration.
- [ ] If contract-sensitive, I regenerated every affected consumer without hand-editing generated files.
- [ ] If required by the affected flow, I built each affected SSR/REST pair and ran the active dependency synchronization command.
- [ ] Managed browser proof was actually executed; a skipped test is not recorded as a pass.
- [ ] The evidence records the revision, worktree attribution, environment/Site/flavor, command, result, and redacted artifact location.
- [ ] Failures and superseded attempts remain truthful in the evidence.
- [ ] Progress status was updated only after the required evidence was retained.

## Final routing

- [ ] Business source or backend tests: use the backend/module workflow.
- [ ] Zova browser/page changes: use the frontend workflow.
- [ ] OpenAPI, generated consumers, or reverse build handoff: use the contract-loop workflow.
- [ ] Requirement, scope, dependency, or durable architecture changes: return to specification planning first.

See [Develop AI Fixtures for Business Modules](/ai/ai-fixture-development) for the full procedure and environment-specific rules.
