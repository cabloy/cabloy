# Skill Routing Matrix

`routing.json` is the machine-readable source for route priorities, boundaries,
handoff targets, and representative routing probes. Keep this Markdown matrix
aligned with that file. The audit rejects unknown skills, duplicate priorities,
invalid handoff targets, and malformed probes.

Use this matrix when a request could match more than one Cabloy skill. Choose the
first applicable row. A specialist row takes precedence over a general row.

| Priority | Request shape                                                                             | Skill                                        | Boundary                                                                                               |
| -------- | ----------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 1        | Local development ports or linked-worktree environment files                              | `cabloy-worktree-environment`                | Preview and confirmation-gated local environment changes only                                          |
| 2        | Suite ZIP creation or import                                                              | `cabloy-suite-pack` or `cabloy-suite-import` | Source bundles only. Do not route product delivery or framework upgrades here                          |
| 3        | Domain identity, suite/module naming, or topology decisions                               | `cabloy-domain-planning`                     | Planning only. Return to spec generation after naming is settled                                       |
| 4        | `repo-specs` creation or maintenance                                                      | `cabloy-spec-generation`                     | Planning authority only. Do not implement source                                                       |
| 5        | One WBS task                                                                              | `cabloy-spec-execution-task`                 | One bounded task. Route a phase, range, or suite remainder to batch execution                          |
| 6        | Phase, range, or suite task set                                                           | `cabloy-spec-execution-batch`                | Coordinator workflow with one task dispatched at a time                                                |
| 7        | Module deletion or retirement                                                             | `cabloy-module-removal`                      | Removal and generated-runtime cleanup                                                                  |
| 8        | Master-detail or nested-detail aggregation                                                | `cabloy-master-detail`                       | Detail shape and aggregate-owned scaffolding                                                           |
| 9        | Existing resource field change                                                            | `cabloy-resource-field-update`               | Field, migration, renderer, and related follow-up                                                      |
| 10       | Contract synchronization, stale generated consumers, or independent SSR Site/flavor setup | `cabloy-contract-loop`                       | Includes application build script orchestration; ordinary source scaffolding stays with its specialist |
| 11       | Backend source scaffolding without contract synchronization as the main task              | `cabloy-backend-scaffold`                    | Vona source generation and backend follow-up                                                           |
| 12       | Frontend source scaffolding without contract synchronization as the main task             | `cabloy-frontend-scaffold`                   | Zova source generation and frontend follow-up                                                          |
| 13       | Zova source tracing or explanation                                                        | `cabloy-zova-source-reading`                 | Read and explain existing behavior. Do not scaffold                                                    |
| 14       | Classification before implementation, or deciding where guidance belongs                  | `cabloy-workflow`                            | Read-only routing. Do not use after a specialist boundary is clear                                     |

When multiple rows apply, preserve the highest-priority specialist and hand off
only the remaining connected work. Contract synchronization is a follow-up
branch when source scaffolding is primary, and it is the primary skill when
generated artifacts or drift diagnosis are the main request.
