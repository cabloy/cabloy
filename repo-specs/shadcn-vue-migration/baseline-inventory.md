# shadcn-vue 迁移基线盘点

> 本记录对应迁移计划 Phase 0 的首个基线任务。它只记录已观察到的仓库事实，不批准 shadcn-vue 接入、DaisyUI 删除或组件迁移。

## 1. 执行信息

- Edition：Cabloy Basic（根目录存在 `__CABLOY_BASIC__`）
- Worktree 分支：`exploration/shadcn-vue-migration-plan`
- 执行 revision：`58d460b14a624c7e0a173ee60961f05ad667d8f1`
- 工作区：执行前为干净状态；本记录为本任务新增的未提交基线文档
- 规格目录：`repo-specs/shadcn-vue-migration/`
- 规格状态：探索/规划；当前目录尚未定义正式 `WBS-*`、`ATP-*`、`progress.md` 或 `test-plan.md` 记录

本记录不包含环境变量值、凭据、端口或机器绝对路径。执行前的工作区为干净状态；当前新增文件尚未提交。

## 2. Zova flavor 与构建映射

实际存在以下 flavor 配置文件：

| Flavor                | 配置入口                                                     | SSR 脚本                                                      | REST 脚本                                                      | SSR 输出                            | REST 输出                            | release 静态资源复制目标                                           |
| --------------------- | ------------------------------------------------------------ | ------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------- | ------------------------------------ | ------------------------------------------------------------------ |
| `cabloyBasicAdmin`    | `zova/src/front/config/config/config.cabloyBasicAdmin.ts`    | `zova/package.original.json`: `build:ssr:cabloyBasicAdmin`    | `zova/package.original.json`: `build:rest:cabloyBasicAdmin`    | `zova/dist/ssr-cabloyBasicAdmin`    | `zova/dist/rest-cabloyBasicAdmin`    | `vona/src/suite/cabloy-basic/modules/basic-siteadmin/assets/site`  |
| `cabloyBasicWeb`      | `zova/src/front/config/config/config.cabloyBasicWeb.ts`      | `zova/package.original.json`: `build:ssr:cabloyBasicWeb`      | `zova/package.original.json`: `build:rest:cabloyBasicWeb`      | `zova/dist/ssr-cabloyBasicWeb`      | `zova/dist/rest-cabloyBasicWeb`      | `vona/src/suite/cabloy-basic/modules/basic-siteweb/assets/site`    |
| `cabloyCommerce`      | `zova/src/front/config/config/config.cabloyCommerce.ts`      | `zova/package.original.json`: `build:ssr:cabloyCommerce`      | `zova/package.original.json`: `build:rest:cabloyCommerce`      | `zova/dist/ssr-cabloyCommerce`      | `zova/dist/rest-cabloyCommerce`      | `vona/src/suite/a-commerce/modules/commerce-siteweb/assets/site`   |
| `cabloyCommerceAdmin` | `zova/src/front/config/config/config.cabloyCommerceAdmin.ts` | `zova/package.original.json`: `build:ssr:cabloyCommerceAdmin` | `zova/package.original.json`: `build:rest:cabloyCommerceAdmin` | `zova/dist/ssr-cabloyCommerceAdmin` | `zova/dist/rest-cabloyCommerceAdmin` | `vona/src/suite/a-commerce/modules/commerce-siteadmin/assets/site` |

所有 flavor 的 REST build 都将结果复制到 `vona/.zova-rest`。构建统一经过 `scripts/buildZovaIsolated.ts`，根目录提供以下配对入口：

- Basic：`npm run build:zova`、`npm run build:zova:admin`、`npm run build:zova:web`
- Commerce：`npm run build:zova:commerce`、`npm run build:zova:commerce:web`、`npm run build:zova:commerce:admin`
- 全部：`npm run build:zova:all`
- 通用显式入口：`npm run build:zova:isolated -- <flavor> [<flavor> ...]`

本任务没有运行 build，也没有修改 `zova/dist`、`vona/.zova-rest` 或其他生成产物。

## 3. 配置与主题入口

### 前端启动与样式

- Tailwind/DaisyUI 入口：`zova/src/css/tailwind.css`
- 应用启动加载：`zova/src/boot/main.ts`
- Quasar/Vite 配置：`zova/quasar.config.ts`
- 共享应用配置：`zova/src/front/config/config/config.ts`
- 边界 loading/error renderer：`zova/src/front/config/config/render.tsx`

`zova/src/css/tailwind.css` 当前包含：

```css
@import 'tailwindcss';
@plugin 'daisyui' {
  themes: light, dark;
}
```

依赖作者源 `zova/package.original.json` 当前声明 `daisyui: ^5.5.19`。本任务未修改该依赖或 Tailwind 配置。

### 主题与 SSR handoff

- 主题 token 扩展：`zova/src/suite/a-home/modules/home-theme/src/types/themeToken.ts`
- 基础 CSS bean：`zova/src/suite/a-home/modules/home-theme/src/bean/css.base.ts`
- 主题实现：`zova/src/suite/a-home/modules/home-theme/src/bean/theme.default.ts`、`theme.orange.ts`
- `body[data-theme]` 与 SSR 双标记处理：`zova/src/suite/a-devui/modules/devui-adapter/src/bean/meta.themeHandler.ts`
- SSR layout handoff：`zova/src/suite/a-home/modules/home-base/src/service/ssrLayout.ts`
- 客户端 SSR theme 读取：`zova/src/suite-vendor/a-zova/modules/a-ssr/src/lib/ssrMetaStore.ts`

观察到的主题状态仍由 Zova Theme Bean 拥有，现有代码通过 `$theme.dark`、`$theme.darkMode` 和 `body[data-theme]` 传递主题状态；没有为 shadcn-vue 建立第二套主题状态。

## 4. Cabloy 行为契约入口

| 行为契约                    | 当前入口                                                                                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 异步按钮与 `onPerform` 行为 | `zova/src/suite/cabloy-basic/modules/basic-button/src/component/button/controller.tsx`、`zova/src/suite/cabloy-basic/modules/basic-button/src/bean/behavior.perform.tsx` |
| Zova 表单字段状态与校验     | `zova/src/suite-vendor/a-zova/modules/a-form/src/component/formField/controller.tsx`、`zova/src/suite-vendor/a-zova/modules/a-form/src/component/formField/render.tsx`   |
| AppModal / routed dialog    | `zova/src/suite/cabloy-basic/modules/basic-app/src/service/appModal.ts`、`zova/src/suite/cabloy-basic/modules/basic-app/src/component/routedDialog/controller.tsx`       |
| 表格与 Resource 表面        | `zova/src/suite-vendor/a-zova/modules/a-table/src/component/table/controller.tsx`、`zova/src/suite/cabloy-basic/modules/basic-table/src/component/table/controller.tsx`  |
| 应用 loading/error 反馈     | `zova/src/front/config/config/render.tsx`                                                                                                                                |

这些入口仍是迁移的行为所有者；本基线任务没有替换或包装它们。

## 5. DaisyUI 静态影响面

使用以下范围进行可复现盘点：`zova/src` 以及 `zova/package.original.json`，匹配 DaisyUI plugin/package 及常见 class/token 家族（按钮、loading、card、drawer、menu、tabs、input、select、textarea、badge、base color、rounded box 等）。

- 匹配行数：`703`
- 含匹配的文件数：`131`
- 直接匹配 `daisyui` 或 `@plugin` 的配置位置：`zova/package.original.json`、`zova/src/css/tailwind.css`

按 suite 统计的含匹配文件数：

| Suite/root       | 文件数 |
| ---------------- | -----: |
| `cabloy-basic`   |     45 |
| `a-home`         |     33 |
| `a-commerce`     |     22 |
| `a-demo`         |     13 |
| `cabloy-mcp`     |      5 |
| `a-training`     |      4 |
| `cabloy-ai`      |      3 |
| `front` / `css`  |      5 |
| package manifest |      1 |

按匹配行统计的主要 class/token 家族：

| 家族                | 匹配行数 |
| ------------------- | -------: |
| `btn-*`             |      245 |
| `text-base-content` |      126 |
| `bg-base-*`         |      112 |
| `card-*`            |       80 |
| `input-*`           |       21 |
| `badge-*`           |       21 |
| `border-base-*`     |       20 |
| `loading-*`         |       18 |
| `menu-*`            |       15 |
| `drawer-*`          |       14 |
| `select-*`          |       13 |
| `tabs-*`            |        8 |
| `textarea-*`        |        4 |
| `rounded-box`       |        4 |

该统计是静态命中下限/盘点结果，不代表每个命中都由 DaisyUI 独占，也不代表可以直接进行正则替换。它确认了影响面跨越基础组件、`a-home`、Commerce、demo、AI/MCP 和 training suite。

## 6. 任务结论

Phase 0 首个基线任务已完成静态盘点：

1. edition、worktree、revision 和工作区状态已确认；
2. Basic/Web/Commerce flavor 及 SSR/REST 配对构建入口已确认；
3. SSR、主题 handoff、Tailwind/DaisyUI 和 Cabloy 行为契约入口已定位；
4. DaisyUI 影响面已按 suite 和 class/token 家族记录；
5. 未安装依赖、未修改组件、未删除 DaisyUI、未运行构建、未修改生成产物。

由于迁移计划仍是探索性计划，且尚无正式 WBS/ATP/progress 记录，本记录不把该任务标记为正式 `verified`，也不授权进入 Phase 1。进入 Phase 1 前仍需确认迁移目标、POC 首个页面、owning module、shadcn-vue/Reka UI 版本及依赖策略等迁移计划第 9 节事项。
