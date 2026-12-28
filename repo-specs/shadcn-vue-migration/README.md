# Cabloy Basic shadcn-vue Migration Exploration

本目录记录 Cabloy Basic 从 DaisyUI 迁移到 shadcn-vue 的探索性评估、迁移边界和分阶段实施计划。

> 当前状态：**探索/规划，不代表已批准实施，也未修改主 checkout。**
>
> 当前 edition：Cabloy Basic（仓库根存在 `__CABLOY_BASIC__`）。

## 文档范围

- [迁移计划](./migration-plan.md)：目标架构、阶段、任务、验收门槛、风险和待决策事项。
- [PRD](./prd.md)：Phase 1 POC 的产品目标、范围和产品要求。
- [SRS](./srs.md)：Phase 1 POC、Phase 1 focused accessibility review 和 Phase 2 foundation 的前端状态、SSR、依赖和迁移技术契约。
- [PDP/WBS](./pdp-wbs.md)：正式 Phase 1 WBS、Phase 2 基础适配 WBS、Phase 3 依赖兼容性评估 WBS、Phase 4 手工 Reka UI adapter WBS、Phase 5 Zova 根级共享组件 WBS、依赖和完成检查。
- [Test Plan](./test-plan.md)：`ATP-SHADCN-POC-01`、`ATP-SHADCN-P2-01` 与 `ATP-SHADCN-P4-01` 验收场景、命令和证据要求。
- [Progress](./progress.md)：WBS 派生状态、开放决策和证据索引。
- [ATP-SHADCN-P4-01 evidence](./evidence/phase-40/ATP-SHADCN-P4-01.md)：手工 `reka-ui@2.13.1` Dialog adapter 的依赖、SSR、Admin/Web E2E、许可证、无 contract 变更和 rollback 证据。
- [ADR 0003](./decisions/0003-reka-ui-shadcn-cli-evaluation.md)：CLI 兼容性评估历史记录，已由 ADR 0004 supersede。
- [ADR 0004](./decisions/0004-manual-reka-ui-shadcn-integration.md)：Accepted 的手工 `reka-ui` / shadcn-vue source integration 方案和实施边界。
- [ADR 0005](./decisions/0005-root-owned-shadcn-components.md)：Accepted 的 Zova 根级共享 source、`components.json` 和 Reka UI 依赖边界。
- [ATP-SHADCN-P5-01 evidence](./evidence/phase-50/ATP-SHADCN-P5-01.md)：Zova 根级共享 Dialog、双实例 portal、依赖迁移和两种 SSR 入口证据。
- [ATP-SHADCN-P3-01 evidence](./evidence/phase-30/ATP-SHADCN-P3-01.md)：Phase 3 exact-version、许可证、CLI、SSR、生成边界和无变更评估证据。
- [基线盘点](./baseline-inventory.md)：Phase 0 首个任务的 edition、flavor、构建映射、主题入口和 DaisyUI 影响面记录。
- [Phase 1 POC 记录](./phase-1-poc.md)：demo-basic owning module 内的 shadcn 风格组件共存实现、验证命令和限制。
- [ATP-SHADCN-POC-01 evidence](./evidence/phase-10/ATP-SHADCN-POC-01.md)：Phase 1 focused acceptance 的 revision、命令、结果和脱敏证据。
- [ATP-SHADCN-P2-01 evidence](./evidence/phase-20/ATP-SHADCN-P2-01.md)：Phase 2 foundation 的 paired build、Admin/Web、主题矩阵和 focused E2E 证据。

## Development Progress Tracking

- [implementation-gantt.svg](./implementation-gantt.svg)：正式 WBS 的阶段、任务顺序、依赖和派生状态。
- [implementation-burndown.svg](./implementation-burndown.svg)：WBS 范围计数和剩余项参考，不是时间趋势或交付预测。
- [progress.md](./progress.md)：任务状态、开放决策、证据指针和下一步。

这些记录是可回看的快照，不是实时活动监控。任务执行会按“证据 → progress → 图表”的顺序更新记录；图表使用相对任务顺序，不代表日历日期或工期承诺。

## 基本判断

Cabloy Basic 可以接入 shadcn-vue，但不适合把它作为 DaisyUI 的直接 npm 替换。推荐采用：

```text
Cabloy/Zova 业务与状态契约
        ↓
Cabloy UI 适配层（ZButton、ZFormField、ZTable、AppModal 等）
        ↓
shadcn-vue / Reka UI 原语
        ↓
Tailwind CSS + Cabloy 主题 token
```

先共存验证，再按基础组件边界逐步迁移；只有完成所有 flavor 和关键交互验收后，才考虑移除 DaisyUI。
