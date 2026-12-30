# A Library Negative Fixture (Expected Audit Failure)

This directory is a deliberately invalid regression fixture for the proposed `a-library` library-management suite. It must fail the current semantic audit because a `resource-field` task mixes backend and frontend work. It is not a production template, planning authority, implementation, acceptance evidence, or release approval.

## Reading Order

1. [Product requirements](./prd.md)
2. [System requirements](./srs.md)
3. [Delivery WBS](./pdp-wbs.md)
4. [Acceptance test plan](./test-plan.md)
5. [Progress register](./progress.md)
6. [Boundary ADR](./decisions/0001-library-boundaries.md)
7. [Implementation Gantt](./implementation-gantt.svg)
8. [Implementation burndown](./implementation-burndown.svg)

## Development Progress Tracking

Open [implementation-gantt.svg](./implementation-gantt.svg) for phases, task order, dependencies, and current status; [implementation-burndown.svg](./implementation-burndown.svg) for the remaining WBS scope count; and [progress.md](./progress.md) for task status, blockers, decisions, and evidence pointers. These files can be revisited at any time, including through this README, to see the latest recorded development progress. Task execution refreshes progress and eligible charts after evidence updates. They are snapshots, not live activity monitoring: without authoritative dates or dated history, the charts do not promise delivery dates or historical trends.

## Product and Technical Baseline

| Item        | Baseline                                                                                      |
| ----------- | --------------------------------------------------------------------------------------------- |
| Edition     | Cabloy Basic (`__CABLOY_BASIC__`)                                                             |
| Suite       | Proposed new `a-library` (`providerId=a`, `suiteName=library`)                                |
| Modules     | `library-book`, `library-loan`                                                                |
| Tenancy     | Active Vona instance is the tenant boundary                                                   |
| Audiences   | Anonymous/regular Web users and existing `systemAdmin` administrators                         |
| Sites       | Reuse observed `basic-siteweb:web` and `basic-siteadmin:admin`; no new SSR site               |
| Persistence | One Book row is one borrowable physical copy; one Loan row is one request/history record      |
| Status      | New baseline; implementation `not-started`; ADR accepted for the confirmed boundary decisions |

## Current or Intended Topology

The targets are explicitly approved new after the user's identity confirmation, but source has not yet been scaffolded:

```text
vona/src/suite/a-library/modules/library-book/
zova/src/suite/a-library/modules/library-book/
vona/src/suite/a-library/modules/library-loan/
zova/src/suite/a-library/modules/library-loan/
```

The applicable package names are `vona-suite-a-library`, `zova-suite-a-library`, `vona-module-library-book`, `zova-module-library-book`, `vona-module-library-loan`, and `zova-module-library-loan`. Book owns the catalog Resource and book persistence. Loan owns borrowing records, lifecycle Actions, availability policy, and My Loans state. Existing Basic image/file, Markdown, Resource, MCP, Web, Admin, and personal-center capabilities are reused rather than duplicated.

## Document Authority

`prd.md` owns product outcomes and business scope. `srs.md` owns technical contracts and boundaries. `pdp-wbs.md` owns delivery sequencing and task completion checks. `test-plan.md` owns executable acceptance scenarios and evidence requirements. `progress.md` is derived status only. The ADR owns the accepted suite boundary decisions. When records disagree, update the upstream authority first and then update downstream mappings and derived views.

## Traceability Chain and Status Rules

The authority chain is PRD → SRS → WBS → ATP. Exact IDs are declared in their owning documents and repeated in declaration-local Traceability fields. New work begins `not-started`; no implementation or ATP evidence is claimed by this baseline. `implementation-complete` and `verified` require later revision-scoped evidence. The charts are derived views and never add scope or completion claims.

## Related Framework Records

- Edition marker: `__CABLOY_BASIC__`
- Root workflow and CLI entry points: [`package.json`](../../../../package.json)
- Existing Basic Web site owner: `vona/src/suite/cabloy-basic/modules/basic-siteweb/`
- Existing Basic Admin site owner: `vona/src/suite/cabloy-basic/modules/basic-siteadmin/`
- Existing personal-center navigation owner: `zova/src/suite/a-home/modules/home-layoutmine/src/component/layoutMine/controller.tsx`
- Existing Basic image and Markdown modules: `zova/src/suite/cabloy-basic/modules/basic-image/` and `zova/src/suite/cabloy-basic/modules/basic-markdown/`
