# Skill Metadata Contract

Every canonical skill directory contains a `metadata.json` file. The governance
audit validates this file before adapters are accepted.

- `version` uses semantic versioning for the skill contract.
- `lastReviewed` and `reviewIntervalDays` define the review window.
- `editionScope` lists the supported Cabloy editions.
- `riskLevel` records the operational impact of a wrong route.
- `writeScope` records the broad write boundary.
- `handoffTargets` must match the routing contract in `routing.json`.

Update `lastReviewed` when the skill's trigger, safety boundary, command path, or
handoff behavior is reviewed. Increase `version` when the contract changes in a
way that can affect activation or execution.
