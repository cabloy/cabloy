# Cabloy Basic shadcn-vue Migration Exploration

本目录记录 Cabloy Basic 从 DaisyUI 迁移到 shadcn-vue 的探索性评估、迁移边界和分阶段实施计划。

> 当前状态：**探索/规划，不代表已批准实施，也未修改主 checkout。**
>
> 当前 edition：Cabloy Basic（仓库根存在 `__CABLOY_BASIC__`）。

## 文档范围

- [迁移计划](./migration-plan.md)：目标架构、阶段、任务、验收门槛、风险和待决策事项。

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
