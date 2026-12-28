# Phase 1 shadcn-vue 共存 POC 记录

> 本记录对应 `migration-plan.md` 的 Phase 1 共存 POC。范围是 `a-demo/demo-basic` 的单个真实页面纵向切片；不代表 DaisyUI 已移除，也不代表全量迁移获批。

## 1. 执行范围

- Edition：Cabloy Basic
- Owning module：`zova/src/suite/a-demo/modules/demo-basic/`
- POC 页面：`/admin/demo/basic/component` 与 `/demo/basic/component`
- 验证 flavor：`cabloyBasicAdmin`、`cabloyBasicWeb`
- UI 形态：本地 owning module 内的 shadcn 风格 Vue 原语适配组件
- 行为所有者：Zova Controller/Bean/IoC、`ZForm`、`ZFormField`、`ZButton` 和 Cabloy Theme Bean
- 依赖策略：未引入 `reka-ui` 或外部 shadcn CLI；未新建应用；未移除 DaisyUI
- 当前 revision 基线：`58d460b14a624c7e0a173ee60961f05ad667d8f1`
- 工作区：dirty；本记录与 POC 源码、E2E 测试均为本次任务的变更，未提交

本记录保存 Phase 1 POC 的实施叙述与限制；正式 WBS/ATP/test-plan/progress authority 已在迁移目录建立，当前状态和证据以 [progress.md](./progress.md) 与 [ATP-SHADCN-POC-01 evidence](./evidence/phase-10/ATP-SHADCN-POC-01.md) 为准。

## 2. 实现内容

新增 owning-module 组件：

- `zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/Button.vue`
- `zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/Card.vue`
- `zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/Badge.vue`
- `zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/Input.vue`
- `zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/Select.vue`
- `zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/Dialog.vue`
- `zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/Popover.vue`

组件只提供 POC 所需的视觉、原生 input/select、Teleport 和 caller-owned overlay 行为：

- `Button.vue` 内部复用 `ZButton`，不重新实现 loading、重复点击保护或错误反馈；
- `Input.vue`、`Select.vue` 通过 `ZFormField` 的 slot 与 `field.setValue()` / `field.handleBlur()` 连接；
- `Dialog.vue` 使用 Teleport 到 `body`，支持关闭按钮、遮罩点击、Escape 和打开后焦点；
- 所有样式使用 `shadcn-poc-*` scoped naming 和由 DaisyUI/Cabloy token 映射的语义变量；
- `body[data-theme]` 和 Cabloy Theme Bean 仍是主题状态来源。

修改：

- `zova/src/suite/a-demo/modules/demo-basic/src/page/component/controller.tsx`
  - 建立 Card/Badge、ZButton、ZForm/ZFormField、Input/Select、Dialog/Popover 纵向切片；
  - 使用 Zod schema 验证 name 和 quantity；
  - 保留 Admin/Web 同一路由和公开 SSR profile。
- `zova/src/css/tailwind.css`
  - 增加 POC semantic token bridge 和 `shadcn-poc-*` 组件样式；
  - 保留 `@plugin 'daisyui'`。
- `zova/src/suite/a-demo/modules/demo-basic/package.json`
  - 在 owning module 边界声明实际使用的 `a-form`、`basic-button`、`home-base` 依赖。
- `repo-e2e/specs/shadcn-vue-poc.spec.ts`
  - 增加 Admin/Web SSR 与 hydration 的 focused browser checks。

## 3. 验收覆盖

| 计划能力                                        | 当前证据                                                             | 结果                  |
| ----------------------------------------------- | -------------------------------------------------------------------- | --------------------- |
| Vue `.vue` 组件在 Quasar/Vite 当前构建中编译    | `npm run tsc:zova`、Basic Admin/Web paired build                     | 通过                  |
| TSX Controller 传递 props、attrs、events、slots | `controller.tsx` + Admin/Web E2E                                     | 通过                  |
| `ZButton` 行为契约保持                          | POC reset action 使用 `ZButton`；Button adapter 复用 `ZButton`       | 通过当前 focused flow |
| `ZFormField` value、blur、校验                  | Input/Select slot + invalid/valid submit flow                        | 通过                  |
| Select 数值语义                                 | quantity 选项使用 numeric values，提交后 E2E 选择 `2`                | 通过                  |
| Dialog/Popover、Escape、focus、Teleport         | focused E2E；Dialog Escape 和 close button；Popover toggle           | 通过                  |
| `body[data-theme]` 与 SSR/hydration             | Admin/Web SSR HTML、hydrated attribute、theme body attribute         | 通过当前 focused flow |
| API/生成 consumer 不变                          | UI-only 变更；未执行 OpenAPI regeneration；未手改 generated consumer | 通过 diff 约束        |
| 不修改 lockfile / `.zova-rest`                  | `git status` 与 build 输出审查                                       | 通过                  |

## 4. 实际命令与结果

### 4.1 依赖同步

```text
npm run deps:zova
```

结果：成功。只同步 Zova 依赖闭包；未手改工作 manifest 或 lockfile。

### 4.2 类型检查

```text
npm run tsc:zova
```

结果：成功，退出码 `0`。

### 4.3 格式和 diff 检查

```text
pnpm exec oxfmt --check zova/src/css/tailwind.css \
  zova/src/suite/a-demo/modules/demo-basic/package.json \
  zova/src/suite/a-demo/modules/demo-basic/src/page/component/controller.tsx \
  zova/src/suite/a-demo/modules/demo-basic/src/component/shadcn/*.vue \
  repo-e2e/specs/shadcn-vue-poc.spec.ts
git diff --check
```

结果：成功。

### 4.4 受影响 flavor 的 paired build

```text
npm run build:zova
```

结果：成功。完成以下 SSR/REST 对：

- `cabloyBasicAdmin`：SSR + REST
- `cabloyBasicWeb`：SSR + REST

构建输出仍包含 DaisyUI，符合共存 POC 范围；未执行 Commerce build，因为本次变更只在 demo-basic 页面和共享 CSS POC 入口，Commerce 未作为直接改造页面纳入本次验收。

### 4.5 focused E2E

```text
npm run test:e2e -- shadcn-vue-poc
```

结果：`2 passed`：

1. Admin SSR 页面：服务端 HTML、hydration、主题、表单 invalid/valid flow、Select 数值、Dialog Escape、Popover toggle；
2. Web SSR 页面：服务端 HTML、hydration、主题、Dialog Teleport 与 close button。

首次 E2E 在 Dialog Escape 断言失败；在同一批准范围内修复 Dialog 的键盘监听和焦点处理后重新构建并重跑，最终 2 个测试全部通过。失败记录未被删除，最终成功结果以本记录为准。

浏览器运行报告由 isolated E2E runner 管理；未在规格目录保留包含机器绝对路径的原始日志。

## 5. POC 结论与限制

- 当前 Quasar + Vite + Vue 3 + Tailwind CSS 4 + Zova SSR 组合可以承载 owning module 内的 `.vue` shadcn 风格原语；
- TSX Controller 可以导入 `.vue` 组件并传递 props、slots 与事件；
- `ZForm`、`ZFormField`、`ZButton` 和 Theme Bean 可以继续作为行为/状态所有者；
- Admin/Web 的当前 SSR paired build 和 focused hydration flow 通过；
- DaisyUI 仍在使用，POC 不证明可以移除 DaisyUI；
- 本次没有引入真正的 `reka-ui` primitive，也没有验证 shadcn-vue CLI 生成模板。因此依赖版本、许可证、Radix/Reka overlay 语义及后续公共 adapter 设计仍需单独决策；
- 本次 Dialog/Popover 是 POC 级本地适配原语，不是 Cabloy `AppModal` 或 routed dialog 的替代品；
- 尚未完成长期跨 suite 组件迁移、Commerce 受影响页面验收、主题全矩阵、完整 keyboard/focus accessibility 审查或 DaisyUI 移除验收。

## 6. 状态

**POC implementation and focused development acceptance complete; the bounded Phase 1 WBS/ATP is formally verified, while broader migration remains exploratory.**

可以把本次 POC 作为进入下一阶段组件适配层设计的依据，但不能据此自动批准：

- 全局替换 DaisyUI；
- 删除 `daisyui` package 或 Tailwind plugin；
- 抽取新的公共 UI adapter module；
- 引入 `reka-ui` / shadcn CLI 版本；
- 迁移 Admin/Web 壳或其他 suite。
