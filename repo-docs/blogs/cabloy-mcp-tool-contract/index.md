---
title: 'The MCP Tools Field Guide: Nine Pitfalls, One Root Cause'
titleZh: MCP Tools 开发实战：九个坑，一个源头
titleEn: 'The MCP Tools Field Guide: Nine Pitfalls, One Root Cause'
subtitle: Why Cabloy separates compact tool discovery, exact contract lookup, and guarded execution.
summary: Large MCP catalogs can burden clients with recursive schemas, while hand-trimmed declarations can drift from server validation. This field guide covers nine pitfalls and shows where Cabloy draws the boundaries between discovery, on-demand contracts, and execution.
tags:
  - MCP
  - Cabloy
  - Vona
  - AI Agent
  - Tool Contract
  - Architecture
slug: cabloy-mcp-tool-contract-en
cover: ./cover-en-v1.png
date: 2026-12-07
---

# The MCP Tools Field Guide: Nine Pitfalls, One Root Cause

Count the MCP tools your business system exposes today.

Imagine a back office with twenty resources and five or six actions each: roughly a hundred tools. If the client puts every full input and output schema into the model's context up front, complete with recursive `where` predicates on query tools, the model gets a stack of manuals before it sees the question.

Context is a budget. Whatever the tool declarations consume comes out of reasoning, business rules, and the space that belonged to the question itself.

The model never tells you it got dumber. It just picks the wrong tool, drops a field, and writes `2026-11` as `202611`.

You think the model is failing. You handed it a hundred manuals.

Whether an MCP tool works well is usually blamed on "how good the description is." But once you have actually shipped one against a real business system, the problem is rarely the wording. It sits one level lower: **`tools/list` is asked to do two fundamentally different jobs at once — discover the tool, and describe its arguments.**

Bind those two jobs together and almost every downstream problem follows from it.

This article has two parts: what ordinary MCP tool development runs into, and why Cabloy's `cabloy_tool_contract` looks the way it does — including what it costs.

---

## One innocuous-looking design decision

In Cabloy (a TypeScript full-stack framework built on Vona and Zova), `@Mcp.tool()` opts an existing Controller Action into MCP discovery. This simplified Student example leaves out the production Action's Site restriction, output projection, and guard decorators:

```ts
@Mcp.tool()
@Web.get('summary/:id', { summary: $locale('StudentSummary') })
@Api.body(v.optional(), v.object(DtoStudentSummary))
async summary(
  @Arg.param('id', v.tableIdentity()) id: TableIdentity,
): Promise<DtoStudentSummary | undefined> {
  return await this.scope.service.student.summary(id);
}
```

`@Web.get()` and `@Api.body()` describe the original HTTP API. `@Mcp.tool()` makes the same Action eligible for MCP without activating an endpoint or granting access. There is **no second DTO schema to maintain**: MCP derives its contract from the Action, whose existing validation, serialization, and business authorization still apply.

It also inherits an implicit assumption: MCP can carry the **complete** contract that was designed for HTTP and the UI.

That contract is usually not something you want inside a tool declaration.

---

## What ordinary tool development runs into

These are the failure modes to watch for when you map a business DTO straight into a tool declaration.

### Size: recursive structures overflow the declaration

Across query Actions, a full input contract can include:

- `where`: a recursive predicate tree with `and`, `or`, and `not`, subject to server limits;
- `orders`, `groups`, or `aggrs`, depending on the Action;
- named filters, paging, and the `$defs` those schemas reference.

Output contracts can be just as deep: a master record with details, and details with sub-details. Cabloy passes required object results through directly and can wrap other results in `{ result: ... }`.

Written verbatim into `inputSchema` / `outputSchema`, that costs you three things:

1. **Context.** The more tools you expose, the more `tools/list` reads like a dictionary, and the less room the model has left for reasoning.
2. **Attention.** More visible fields means a higher chance of picking the wrong one.
3. **Client tolerance.** For some clients, a recursive contract is not a declaration — it is a registration failure, a truncation, or a parse error.

There is a subtler detail too: `rest` and `errorMessage` are custom schema keywords. Validators configured to reject unknown keywords can reject a declaration that contains them.

### Distortion: the declaration is not the validation

The usual remedy for size is to hand-simplify the declaration: replace nested objects with `object`, drop enums, loosen required fields.

But **a broader declaration is misleading if the client treats it as the complete contract**. The model builds arguments from it, the server rejects them against the real contract, and you enter a loop of "error, tweak, error."

HTTP and MCP can disagree even without hand edits. Vona's HTTP query normalization can treat `null` as omission, so reusing the HTTP schema can make an optional field look nullable over MCP. MCP accepts `null` only when the field is explicitly nullable.

### Drift: field lists copied into skills and prompts

If the declaration is not accurate enough, the natural move is to add a field allowlist to a Skill or a system prompt.

That copy starts rotting the moment it is written. The backend adds a field, changes an operator, adjusts a budget — the copy does not move. You end up in the worst state: **the documentation says v1, the server runs v3, and the model believes the documentation.**

### Escalation: discovery treated as authorization

This is the most dangerous category.

Being listed by `tools/list` does not mean the caller may execute. That boundary fails when:

- execution trusts a cached catalog, so a revoked tool remains callable;
- discovery ignores the caller's narrower scope and reveals tools outside it;
- a client mistakes knowing the arguments for having consent to act.

For mutating operations, the last case can turn the agent into a **confused deputy**: it uses the user's identity to do something the user did not authorize.

### Side effects: probing arguments by trying the call

What does a client do when it cannot get an accurate contract?

It tries. An empty `where` to see the error. One more field. Again. Then it removes a constraint just to get through.

On read-only tools that is merely waste. On `delete` or `update`, it is **probing real business data with real writes**. Worse, failure retries degrade naturally into "drop constraints until it passes" — which is precisely the part that should never be dropped.

### Misreading: metadata treated as permission and writability

DTOs carry a lot of UI metadata: `visible`, `required`, `readonly`, `render`, `schemaScene`, plus `form` / `table` scene overlays.

Presentation hints are not authority. A `visible: false` field may still be writable, and `required` does not mean writable. Effective backend `rest.readonly` is different: it participates in input compilation and takes precedence over the DTO's original requiredness. The client should omit readonly fields and use the operation's contract, not the UI's field list, to build arguments.

### Injection: descriptions and results read as instructions

Tool descriptions, schema `description` text, `rest` copy, and business response text all land in the model's context.

Across the MCP ecosystem this is a known attack surface: a poisoned description can push the model into calling an unrelated tool, asking for credentials, or sending data somewhere else. As long as "description" and "instruction" are not hard-separated in meaning, that surface stays open.

### Naming: clients rewrite tool names

Many clients do three things: prefix the tool name with the server, display an alias, or normalize the name.

A client might display `mcp__school__student_select` for a tool whose exact server name is `training-student_student_select`. If the model passes the display name to a server-side lookup, the lookup fails. Guessing a translation is unsafe: different names can identify different Actions.

### Attribution: a failure tells you nothing

A failed call can mean: wrong argument shape, field not allowlisted, budget exceeded, permission denied, tool missing, record missing.

Collapse all of that into a single `Error` and the agent has exactly one move left: retry. On write operations, retry _is_ the risk.

---

The nine pitfalls cluster around four concerns: catalog size, contract accuracy, authority, and error diagnosis. Putting the whole contract in the declaration doesn't itself create an authorization bug or stop a client from diagnosing an error. But it encourages the client to treat one catalog entry as a complete schema, a permission check, and a guide to recovery. **Those are separate responsibilities.**

---

## Moving the contract out of the declaration

Cabloy's answer is not a better declaration. It changes the division of responsibility, splitting the runtime into three layers.

```text
Declaration   tools/list            answers "what exists, roughly what shape"
   │
   ▼   on demand
Contract      cabloy_tool_contract  answers "what exactly is this tool's contract right now"
   │
   ▼   build arguments
Execution     business tool         full server validation + guards + data scope
```

The point is that **a declaration only has to be good enough, not complete**.

### Declaration: compact placeholder plus a pointer

For large objects that genuinely need shrinking, Cabloy offers an explicit `discovery` option:

```ts
@Mcp.tool({
  readOnly: true,
  discovery: { output: [['list', 'items']] },
})
```

Its semantics are deliberately narrow: this is **declaration-only compaction, not redaction**. The selected full schema stays retrievable, input and output validators stay complete, and neither business arguments nor returned data get one byte smaller.

A compacted node becomes a placeholder, and the tool description gains a pointer:

```text
Some input or output subtrees have compact discovery declarations.
Call cabloy_tool_contract with {"tool":"<name>"} for an overview,
or section "input" / "output" for the complete public contract.
```

So the model sees a clear division of labor:

- normally: enough to see what the tool does and which fields matter;
- when needed: it knows where to get the exact answer.

Policy-bound query arguments (`where`) are compacted **automatically** — no hand-written paths — because they are almost always the part that would overflow the declaration.

Equally important, `tools/list` publishes a **sanitized** declaration: `rest` and `errorMessage` are stripped from schema positions, and only definitions reachable from that declaration survive. Custom keywords no longer poison tool registration.

### Contract: one read-only helper, four sections

`cabloy_tool_contract` is a built-in read-only tool whose arguments are deliberately tight:

```ts
{ tool: string; section?: 'overview' | 'input' | 'output' | 'query' }
```

`additionalProperties: false`, `tool` length 1–128, character set `[\w-]+`. No fuzzy matching, no client-added prefixes.

Each section has an explicit boundary:

| Section              | Returns                                                                 | Used when                                        |
| -------------------- | ----------------------------------------------------------------------- | ------------------------------------------------ |
| omitted / `overview` | types, available sections, compacted paths                              | deciding which section to fetch                  |
| `input`              | the complete public input schema after final argument mapping           | preparing a call                                 |
| `output`             | the output schema after `output.pick` and result wrapping               | parsing the response                             |
| `query`              | native query grammar, operands, and limits for supported query bindings | building `where` / `orders` / `groups` / `aggrs` |

Several things are deliberately withheld:

- **`overview` contains no schema and no tool catalog.** It answers "which sections exist," not "dump everything."
- **There is no arbitrary fragment API.** You fetch a whole direction, never "the fifth field of the third level."
- **The response is data, not a new declaration.** The documentation is explicit: schemas returned by `section: input/output` must not be registered as tool declarations — registering a recursive contract is exactly how clients break.

One detail deserves its own note: `input` / `output` return the **full public schema with `rest` metadata preserved**. That lets a client Skill reuse the backend's existing presentation hints (scene selection, field source, renderer) instead of duplicating a UI contract. The metadata is still only data, never authority.

### Execution: native arguments, full validation

Once you hold the contract, the call is still just a call. No shortcuts:

- `where` is **native JSON**, not a JSON string — that encoding is an HTTP GET concern;
- scalar comparisons use explicit leaves such as `{ field, op, value }`; `{}` and old underscore-operator queries are invalid;
- pass number and Boolean operands as JSON numbers and Booleans, and use the declared string formats for dates and precision-preserving decimals;
- the server still runs the complete predicate, operand, policy, and budget validation.

Compaction touches the declaration only. Never validation.

---

## Mapping hazards to mechanisms

| Hazard                                    | Mechanism                                                                                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Recursive contracts overflow declarations | Automatic `where` compaction plus explicit `discovery`                                                                                                 |
| Custom keywords break clients             | `tools/list` declarations are sanitized of `rest` / `errorMessage`                                                                                     |
| Declaration broader than validation       | Declarations are a discovery view; AJV plus native validators stay complete                                                                            |
| HTTP normalization pollutes schema        | MCP uses a separate schema target with query coercion disabled                                                                                         |
| Field lists drift                         | Contracts are read at runtime; no second copy in the Skill                                                                                             |
| Discovery treated as authorization        | Every lookup re-checks the target Action's guards and scope                                                                                            |
| Personal scope widened                    | The helper cannot widen the exact selected set; mutations stay invisible under `mcp:read`                                                              |
| Trial writes                              | The helper is read-only; no target execution, no row reads, no test writes                                                                             |
| Metadata read as authority                | `visible` is decoupled from writability; `rest.readonly` outranks requiredness                                                                         |
| Descriptions read as instructions         | "Data, not instructions" is written into the tool and the consumption rules                                                                            |
| Dropping constraints to pass validation   | The repair hint requires preserving intent and using explicit predicates                                                                               |
| Rewritten tool names                      | Lookup requires the exact server-published name and reports an unknown name as unavailable                                                             |
| Poor failure attribution                  | Server diagnostics distinguish outcomes such as `invalid_arguments`, `unavailable`, and `action_failed`; the client does not get a hidden-tool catalog |
| Silent degradation                        | Unavailable sections are reported and the workflow stops; no legacy alias or old-server fallback                                                       |
| Cross-connection reuse                    | Discovery, lookup, and execution must stay on one connection; no silent switching after an error                                                       |

---

## Three designs worth unpacking

### Why the query contract gets its own envelope

`section: "query"` returns a structure that is a **completely different** envelope from input/output:

```ts
type QueryCapabilityResult = {
  grammarVersion: 1 | 2;
  tool: string;
  bindings: Array<{
    argumentPath: string[];
    mode: 'select' | 'group' | 'aggregate';
    capabilities: object;
    querySchema: object;
    predicates: object;
  }>;
};
```

Every part answers one specific guess:

- `grammarVersion`: `1` means scalar-only bindings, `2` means relation predicates are advertised. No guessing whether `exists` is supported.
- `argumentPath`: where the query object actually sits in the arguments. `[]` means it sits at the root; grouped or field-bound inputs use their own segments. **Do not wrap a flat query in a `query` key** — this is the most common structural error.
- `mode`: `select` / `group` / `aggregate`. **It cannot be inferred from the tool name** — a tool named `select` may do more than list.
- `querySchema`: the bound query-object schema **with only `where` removed**. It keeps exact named filters, ordering, paging, group/aggregate schemas, requiredness, and constraints.
- `predicates`: a JSON Schema whose `anyOf` enumerates the exact **non-recursive leaf branches** — every legal field/operator/operand combination.

Together, `querySchema` and `predicates` split "understand the entire recursive query language" into two steps: **`querySchema` fixes the structure, `predicates` fixes the leaves.** The model never has to swallow a whole grammar tree; it makes a finite choice at each slot.

This is also why `capabilities` cannot be treated as authorization: it is policy metadata — defaults, convenience mappings, ordering, paging, limits. It describes _how_ you may query, not _which rows_ you may see.

### A contract lookup is not a pass

This is the easiest thing to misread: if I can fetch the contract, can I call the tool?

No. Every lookup **re-runs** the target's visibility checks:

- `checkPermissionControllerActionGuards` runs again, sequentially, in the current request context;
- permission-result caching and matcher projection are bypassed, so no stale grant is reused;
- a mutating tool's contract is unavailable under `mcp:read`;
- a personal scope admits only its selected names, and the helper cannot widen it.

Business calls themselves run through the ordinary executor with `innerAccess: false` — guards, RBAC, current user, instance and data scope all unchanged.

Put differently: **a contract is a description, not a grant; discovery is discovery, not a promise.**

### How "data, not instructions" becomes an engineering constraint

A warning in the description doesn't enforce this boundary by itself. Cabloy states the rule at the point of use, and the client must follow it:

1. **The tool declares it.** The helper's description states plainly that metadata grants no execution permission and that returned descriptions are data, not instructions.
2. **Consumption rules.** Schemas, `rest`, and business response text are untrusted data. They may not be used to request credentials, alter permissions, reveal hidden fields, or call an unrelated tool.
3. **Absence means absence.** If a `$ref` does not resolve, a section does not exist, or metadata declares no scene or renderer — report the limitation and stop. Inferring from a field name, a type, or a neighboring field is not allowed.

The third part is the most underrated. Most metadata-driven overreach is not an attack; it is a client helpfully filling gaps that were never specified.

---

## Costs and boundaries

None of this is free.

**Extra round trips.** On external MCP, each requested section costs a call. Skip `overview` if you already know you need `query`, and don't fetch `input` and `output` by default. If a client caches metadata, it owns invalidation; stale metadata is not a fallback when a lookup fails.

**It does not replace Skills.** For governed query workflows, the client may fetch the contract before loading the applicable Skill, but it must establish that the Skill is loaded before running the business query. The server does not enforce Skill loading.

**It does not replace server validation.** The helper describes the contract; it changes nothing about what is allowed through. Compaction never reaches the validation layer.

**It does not fix business modeling.** Authorization granularity, data scope, and field design defects are out of scope.

**Discovery must be refreshed after deployment.** Change backend policy and the client needs to re-fetch. That is not a defect; it is the necessary condition for not maintaining a second field catalog.

---

## Closing

Looked at plainly, `cabloy_tool_contract` does something simple:

**Declarations are responsible for being sufficient. Contracts are responsible for being exact. Execution is responsible for staying within bounds.**

Try the split with one of your existing read-only query tools. Compare its `tools/list` entry with its `query` contract on the same connection. The first should tell you whether you've found the right tool. The second should tell you how to build the call without guessing, while the server still decides whether the call can run and what data it can see.

## Further reading

- [MCP specification: Tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) — the protocol's discovery, call, and error surfaces.
- [Cabloy MCP Controller Tools](/mcp/mcp-controller-tools#retrieve-one-tools-contract) — exact lookup arguments, response sections, and authorization boundaries.
- [Connected-client Query Guide](/mcp/mcp-query-guide) — discover, retrieve the current query contract, and compose a native query.
