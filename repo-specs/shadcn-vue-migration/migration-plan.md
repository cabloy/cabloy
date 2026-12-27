# Cabloy Basic shadcn-vue 迁移计划（探索版）

## 1. 文档状态与决策边界

- 状态：探索性计划，待确认后才进入实现。
- 适用 edition：Cabloy Basic。
- 规划分支：`exploration/shadcn-vue-migration-plan`。
- 规划 worktree：`.claude/worktrees/plan-shadcn-vue-migration/`。
- 本计划不批准直接删除 DaisyUI，不批准全量代码迁移，也不批准新增独立 Vue/Vite 应用。
- 本计划不改变 Vona 后端、OpenAPI 契约、Resource/Model 数据所有权或 Zova Controller/Bean/IoC 架构。

## 2. 目标与非目标

### 2.1 目标

1. 评估 shadcn-vue 在当前 Quasar + Vite + Vue 3 + Tailwind CSS 4 + Zova SSR 组合中的可用性。
2. 建立与 Cabloy 现有 UI 行为契约兼容的适配边界。
3. 用一个真实、可回归的 Admin/Web 纵向切片验证：组件编译、TSX 互操作、主题、SSR hydration、表单字段、异步按钮和交互原语。
4. 在验证通过后，按基础组件层、布局层、业务 suite 层逐步迁移。
5. 保留可回滚路径；DaisyUI 只有在所有直接消费者清理并通过验收后才移除。

### 2.2 非目标

- 不把 shadcn-vue 的表单状态管理替换为 Zova `ZForm` / `ZFormField` 的状态和校验。
- 不让 shadcn Dialog 替代 Cabloy 的 AppModal / routed dialog API。
- 不让 shadcn DataTable 替代 TanStack Table、ZTable、Resource action 和权限行为。
- 不修改后端 DTO、OpenAPI 或生成的 REST consumer。
- 不移除 Quasar；shadcn-vue 是组件/样式原语，不是应用运行时替代品。
- 不在未确认的情况下新增全局 alias、手改生成 manifest、lockfile 或 `.zova-rest` artifact。
- 不将 Web/Admin 的主题状态改成独立于 Cabloy Theme Bean 的第二套状态。

## 3. 当前基线与影响面

### 3.1 当前技术基线

- 根标记：`__CABLOY_BASIC__`。
- 前端：Vue 3.5、Quasar CLI/Vite、Zova Controller/Bean/IoC、TSX。
- 样式：Tailwind CSS 4；`zova/src/css/tailwind.css` 全局加载 DaisyUI plugin。
- 主题：`body[data-theme="light|dark"]`、Cabloy Theme Bean、`ThemeToken`、SSR 主题 handoff。
- 基础契约：`ZButton`、`ZForm`、`ZFormField`、`ZTable`、AppModal/routed dialog、`ZIcon`。
- 关键 flavor：`cabloyBasicAdmin`、`cabloyBasicWeb`；Commerce flavor 也会消费共享基础层，必须在影响到它们时配对验证。

### 3.2 已观察到的 DaisyUI 影响面

静态盘点的下限是 `zova/src` 中约 114 个命中 DaisyUI 相关 class/token 的文件，分布在：

- `cabloy-basic`：基础按钮、表单、页面、表格、details、file、select、date 等；
- `a-home`：Admin/Web/Mine layout、登录、主题、导航和菜单；
- `a-commerce`：Commerce Web/Admin 页面和业务操作；
- `a-demo`、`cabloy-mcp`、`cabloy-ai`、`a-training`：示例和业务界面。

典型直接依赖包括：`btn-*`、`loading-*`、`card-*`、`drawer-*`、`menu-*`、`tabs-*`、`input/select/textarea-*`、`badge-*`、`bg-base-*`、`text-base-content`、`border-base-*`、`rounded-box`。

这意味着移除 DaisyUI 是跨 suite 的前端基础层迁移，而不是单一 package 替换。

## 4. 目标架构

### 4.1 分层原则

业务模块依赖 Cabloy 的稳定 UI contract，不直接依赖 shadcn-vue 组件的内部路径：

```text
业务页面 / Resource / 生成的 schema consumer
                 ↓
Cabloy/Zova 基础 UI contract
                 ↓
Cabloy adapter（行为、schema、权限、SSR、资源生命周期）
                 ↓
shadcn-vue component source + Reka UI primitive
                 ↓
Tailwind semantic tokens
```

shadcn-vue 组件源码可放在拥有它的 Zova module 中；只有确有跨模块公共契约时，才提供 Zova `Z*` facade 或模块公共导出。不要把复制进来的组件当作新的全局 IoC/Model 状态所有者。

### 4.2 主题策略

Cabloy Theme Bean 继续是唯一主题状态源。shadcn 语义 token 应映射到 Cabloy `ThemeToken` 和 `body[data-theme]`：

- 不另起独立 `.dark` 状态；
- 明确 `background/foreground/muted/border/primary/destructive/ring/radius` 等 token；
- 避免与 DaisyUI 的 `--color-primary`、`--color-base-*` 发生未定义覆盖；
- 检查 Teleport 目标是否能继承 token；必要时在真实挂载根提供稳定 token；
- 保留无 cookie Web SSR 的双标记和 hydration 等价首帧策略。

建议先建立 scoped token bridge，再决定是否替换全局 CSS 变量；不要直接复制一整份 shadcn 模板全局 CSS。

### 4.3 行为所有权

| 能力 | 继续由谁拥有 | shadcn-vue 的职责 |
|---|---|---|
| 异步按钮、重复点击、错误处理 | `ZButton` / `behavior.perform` | 外观、variant、size、基础 spinner 原语 |
| Schema、字段值、blur、校验、readonly | `ZForm` / `ZFormField` / provider | Input、Select、Checkbox、Switch 的视觉与交互原语 |
| Resource 查询、权限、action、表格状态 | ModelResource / ZTable / TanStack Table | table、checkbox、badge、按钮外观 |
| AppModal / routed dialog 生命周期和返回值 | Cabloy AppModal | Dialog 内容、焦点和视觉行为，按场景适配 |
| 主题状态与 SSR handoff | Cabloy Theme Bean / MetaThemeHandler | 消费语义 token |
| 图标契约 | `ZIcon` | 可选的内部图标，不强制替换现有图标系统 |

## 5. 分阶段实施路线

### Phase 0：准备与基线

**目的：** 固定影响面，避免一开始全局删除 DaisyUI。

任务：

- 确认当前主 checkout、worktree、edition marker 和实际 flavor 映射。
- 生成或维护 DaisyUI class/token 盘点，按 `basic-*`、`a-home`、业务 suite 分类。
- 确认 `package.original.json`、工作 manifest、Tailwind CSS、Quasar/Vite 和 SSR 主题入口。
- 记录现有关键路径基线：登录、主题切换、ZForm 校验/提交、ZTable 选择/分页/操作、AppModal、Admin/Web 首屏。
- 不改生成 manifest、lockfile、`.zova-rest` 或共享环境文件。

完成门槛：

- 影响文件清单可重现；
- 关键 flavor 和对应 SSR/REST 输出路径已确认；
- 基线检查没有把未验证的旧结果标为迁移通过。

### Phase 1：共存 POC

**目的：** 验证 shadcn-vue 在 Zova 组件边界内可运行。

建议切片包含：

- 一个 Card/Badge 视觉组件；
- 一个 Button，但仍通过 `ZButton` 保留 `onPerform`、loading、disabled、onError；
- 一个 Input，通过 `ZFormField` 绑定值、blur 和校验；
- 一个 Select，验证字符串、数字、空值和 readonly；
- 一个简单 Dialog/Popover，验证 Escape、focus、Teleport；
- light/dark 切换；
- Admin 或 Web SSR 首屏及 hydration。

实现约束：

- shadcn-vue 组件源码放在 owning module 的 `src` 内；
- `.vue` 显式导入，TSX 相对源码导入保持真实后缀；
- 只声明实际使用的依赖，例如选定版本需要的 `reka-ui` 或其他 primitive；
- 通过 owning module 的 package/lifecycle boundary 声明依赖，并按仓库规则运行依赖同步；
- 不改 Zova core，不创建第二个应用，不让 POC 形成第二套数据/表单/主题状态；
- 对 shadcn 常见 `@/` alias 进行显式校准，不能假定独立脚手架配置适用于 Quasar 的 `configFile: false` 构建。

完成门槛：

- `npm run tsc:zova` 通过；
- 受影响 flavor 的普通 `build:zova:*` wrapper 或 `npm run build:zova:isolated -- <flavor>` 通过；
- SSR HTML 与 hydration 首帧无主题/组件结构不一致；
- 键盘、Escape、焦点、disabled、loading、错误反馈和 Select 值类型通过手工或已有浏览器检查；
- POC 不要求移除 DaisyUI。

### Phase 2：基础组件适配层

按风险从低到高：

1. Card、Badge、Separator、Label、Typography/token；
2. Button、Spinner、Alert/Error/Empty state；
3. Input、Textarea、Checkbox、Switch；
4. Select、Combobox、Popover、DatePicker；
5. Tabs、Menu、Dropdown；
6. Dialog、Drawer、Sheet；
7. Table shell，再到列配置、选择、固定列、Resource action；
8. File/Image/Resource picker 等专用字段。

每个组件必须保持现有 Cabloy 行为契约，至少检查：

- props、attrs、事件、slots、ref；
- loading / disabled / readonly；
- schema validation 和 blur；
- locale 变化后的 schema 重新获取；
- SSR/hydration；
- ARIA、焦点和键盘；
- Teleport 和 nested overlay；
- 现有 testid、业务 action 和权限边界。

优先改 `basic-*` 的共享 renderer/provider，而不是批量替换业务页面 class。对仍然需要过渡的业务 class，可以暂时保留兼容 token，但不得把兼容层无限期当成新的公共 API。

### Phase 3：Admin/Web 壳迁移

在基础组件稳定后，迁移：

- Admin sidebar/drawer；
- Web mobile menu；
- header/navbar；
- menu、tabs、dropdown；
- theme、locale、user actions；
- routed dialog 的视觉壳。

必须单独验证 `cabloyBasicAdmin` 和 `cabloyBasicWeb`，不能用一个 flavor 的结果替代另一个 flavor。Commerce flavor 如消费被改造的共享 layout/component，也要完成对应 SSR/REST 配对构建。

### Phase 4：业务 suite 清理

按实际消费和批准范围迁移：

- `a-home` 登录、法律同意、个人中心；
- `cabloy-basic` demo/basic modules；
- `a-commerce` Web/Admin；
- `cabloy-ai`、`cabloy-mcp`、`a-training` 等直接写 DaisyUI class 的页面。

业务页面不得引入与现有 Model/Resource/Form/权限重复的状态所有者。迁移后删除不再使用的 DaisyUI class，不进行无关视觉重设计。

### Phase 5：DaisyUI 移除决策

只有满足以下条件，才提出移除 `daisyui` package 和 `@plugin 'daisyui'` 的变更：

- 直接源码消费者已经清理或明确豁免；
- 没有关键页面依赖 DaisyUI 的隐式布局/交互 CSS；
- 基础组件、Admin/Web 壳和受影响业务 suite 已完成验收；
- light/dark、Web public SSR、session SSR、Admin SSR 均无回归；
- affected flavor 的 SSR/REST 配对构建已完成；
- 全局 grep 只剩有意保留的历史文档/测试说明，且有说明；
- 主 checkout 的发布与回滚策略已获得明确批准。

移除依赖时只修改 `zova/package.original.json` 的作者源并运行正式依赖同步流程，不手改工作 manifest 或 lockfile。

## 6. POC 验收矩阵

| ID | 验收 | 证据 |
|---|---|---|
| POC-01 | shadcn-vue `.vue` 组件在当前 Quasar/Vite 构建中编译 | `npm run tsc:zova`、affected build 输出 |
| POC-02 | TSX Controller 可传 props、attrs、events、slots | POC 页面源码 + 浏览器检查 |
| POC-03 | `ZButton` 的 loading、防重复点击、disabled、onError 保持 | focused test / browser evidence |
| POC-04 | ZFormField 的值、blur、校验、readonly 保持 | focused form scenario |
| POC-05 | Select 保持 string/number/null/empty 值语义 | focused select scenario |
| POC-06 | Dialog/Popover 的 Escape、focus、Teleport 和 nested overlay 正常 | browser evidence |
| POC-07 | `body[data-theme]` 驱动 light/dark，SSR 与 hydration 首帧一致 | Admin/Web SSR browser evidence |
| POC-08 | 既有业务模型、Resource、权限和 API 契约不变 | diff review + existing flow checks |
| POC-09 | POC 不修改生成 consumer、lockfile、`.zova-rest` | `git diff` / generated-file review |

## 7. 验证策略

### 7.1 每个阶段

- 先运行最窄的类型检查或 focused test；
- 再运行受影响 flavor 的普通 `build:zova:*` wrapper 或 universal isolated build；
- SSR/REST 必须成对完成，不能只运行 REST build；
- UI-only 变更不需要 OpenAPI regeneration；
- 涉及生成依赖或 flavor 产物时，按仓库 contract/reverse-chain 规则同步并核对输出；
- 运行与变更直接相关的浏览器/E2E 场景，不把未受影响的通用登录检查重复设为每次业务验收阻塞。

### 7.2 最终移除 DaisyUI 前

至少覆盖：

- Admin 与 Web 登录/首屏；
- Web public 无 cookie SSR 和 session SSR 的主题/首屏；
- 主题切换与语言切换；
- 基础 schema 表单创建/编辑、字段校验、readonly；
- Select、Date、File/Image、Resource picker；
- Table 选择、分页、列操作、Resource action；
- AppModal/routed dialog、Escape、focus、Teleport；
- Commerce 受影响页面；
- AI/MCP 等直接使用共享 UI 的页面；
- `tsc:zova`、affected paired builds、必要的 E2E 和最终 grep。

## 8. 主要风险与应对

| 风险 | 影响 | 应对 |
|---|---|---|
| 把 shadcn 当作 DaisyUI class 替换 | 高 | 先定义 Cabloy UI contract 和 adapter，不批量正则替换 |
| Zova Form 状态被第二套 form state 接管 | 高 | ZForm/ZFormField 继续拥有 schema、value、blur、validation |
| Select 类型或空值语义改变 | 高 | 先保留 native select 或单独 adapter，增加值类型场景 |
| Dialog 与 AppModal 双重生命周期 | 高 | 明确应用级 modal 与 caller-owned Dialog 的边界 |
| `data-theme` 与 `.dark` 冲突 | 高 | 统一到 Cabloy Theme Bean 和 data-theme token；验证 SSR |
| Teleport 丢失局部 token | 中高 | 检查真实 Teleport target，提供稳定主题根 |
| Quasar 配置被独立 shadcn CLI 覆盖 | 中高 | 不建立第二 Vite 配置；校准 components.json、alias、CSS 输出 |
| DaisyUI CSS 隐式承担布局/交互 | 高 | 逐组件验证 drawer/menu/tabs/dropdown，不只看截图 |
| 只构建 SSR 或只构建 REST | 高 | 使用 paired flavor build，完成 SSR + REST 对 |
| 生成文件被手动修改 | 高 | 只改 author source，按生成流程同步 |
| 两套视觉 token 互相覆盖 | 中高 | scoped semantic token bridge，检查 CSS 顺序和变量命名 |
| 迁移变成无边界视觉重设计 | 中 | 以组件/行为 contract 为范围，另立设计任务 |

## 9. 待决策事项

在 Phase 1 开始前确认：

1. 目标是“长期共存”还是“最终移除 DaisyUI”；本计划默认后者是条件性目标。
2. POC 的首个实际页面是 Basic Admin、Basic Web 还是独立 demo 页面。
3. 首期是否允许只迁移 `cabloyBasicAdmin`，还是必须同时覆盖 Basic Web。
4. shadcn-vue 组件源码的 owning module：现有 `basic-*` module，还是新建一个 UI adapter module。
5. 选用的 shadcn-vue / Reka UI 版本及其许可证、SSR 支持、依赖声明方式。
6. 是否接受在过渡期保留 DaisyUI class/token 兼容层。
7. `ZButton`、`ZFormField`、AppModal、ZTable 的公共 API 是否保持完全兼容。
8. 是否需要同步更新 Cabloy CLI 生成模板和 frontend 文档；本计划默认 POC 阶段不改 generator。
9. 迁移完成的发布版本与回滚方式。

## 10. 当前结论

- **接入 shadcn-vue：可行，推荐先做 POC。**
- **DaisyUI 与 shadcn-vue 共存：风险最低，适合探索。**
- **替换共享基础组件：可行，但需要保留 Cabloy 行为契约。**
- **全量移除 DaisyUI：可行但属于跨 suite 的较大前端基础设施项目。**
- **直接让 shadcn-vue 替代 Zova Form、Resource、AppModal：不推荐。**

本计划的下一步不是全局卸载 DaisyUI，而是确认 POC 范围，并在独立 worktree 中完成最小、可回滚、可验证的纵向切片。
