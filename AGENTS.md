# AGENTS

Project-specific guidance for AI coding agents.

UI 基础组件统一位于 `@/components/ui/*`（基于 Radix Primitives + Tailwind CSS v4 + Origin UI / Dice UI 模式，上层动效与交互使用 `motion/react`、`@number-flow/react`、`cmdk`、`sonner`、`vaul`、`@dnd-kit/core`）。业务页面与业务组件禁止直接依赖底层无头原语包，应通过 `@/components/ui/*` 消费。

机构端数据图表统一从 `@/components/charts` 导入。时间序列使用 Lightweight Charts 原生系列，分类、层级、地理和关系图使用同一引擎的 pane primitive。需要新图型时扩展公共组件，并从入口导出。业务页只负责数据口径、格式化和筛选联动。构建会执行 `pnpm run check:charts`。
