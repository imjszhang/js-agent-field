# js-agent-field：给多个本地 Agent 一个共享认知场

> 日期：2026-06-08  
> 更新：2026-06-08 21:31:50 +08:00  
> 项目：js-agent-field  
> 类型：架构设计 / 功能实现  
> 来源：Cursor Agent 对话

---

## 目录

1. [背景与动机](#1-背景与动机)
2. [分析过程](#2-分析过程)
3. [方案设计](#3-方案设计)
4. [实现要点](#4-实现要点)
5. [验证与测试](#5-验证与测试)
6. [后续演化](#6-后续演化)

---

## 1. 背景与动机

这次问题从两个项目的协作开始：`js-moltbook` 是一个运营执行 Agent，`js-evolution-agent` 是一个进化反思 Agent。它们都属于同一个个人 Agent 生态，未来类似 Agent 还会继续增加。

真正的问题不是“这两个 Agent 怎么互相调用”。

真正的问题是：当 Agent 数量从 2 个变成 N 个时，协作关系不能变成 N×N 的点对点耦合。每个 Agent 不应该知道其他 Agent 的内部实现，也不应该绑定某个具体平台，例如 OpenClaw。

因此，本次目标是创建一个独立包 `js-agent-field`：

- 提供一个本地文件系统上的共享认知场。
- 让 Agent 通过事实、意图、回执间接协作。
- 基于已有的 `js-intel-store` 存储能力实现，不重复造存储引擎。
- 不依赖 OpenClaw、不依赖网络、不引入中心调度器。

---

## 2. 分析过程

已有生态里已经有几块基础设施：

| 项目 | 已有能力 | 不足 |
| --- | --- | --- |
| `js-intel-store` | 文件型结构化存储，支持 `daily_jsonl`、`entity_json`、`append_jsonl` 等策略 | 只解决“怎么存”，没有跨 Agent 协作语义 |
| `js-evolution-engine` | OADA 进化循环与内部决策队列 | 队列偏单 Agent 内部，不是多 Agent 共享场 |
| `js-moltbook` | 业务执行、采集、发布、分析 | 不应直接依赖某个进化 Agent 或 OpenClaw 通道 |

由此得出的设计判断是：

1. Agent 之间不要互相调用，而是共同读写一个共享环境。
2. 共享环境里的数据必须有语义，不能只是随意 JSON。
3. 最小语义集合应该足够小，避免第一版就变成平台。

最终收敛为三个原语：

| 原语 | 含义 | 典型场景 |
| --- | --- | --- |
| Fact | 某个 Agent 发布的观察或结果 | `moltbook` 发布 X 互动数据 |
| Intent | 希望某个能力被执行 | `evolution` 请求更新内容策略 |
| Receipt | Intent 的执行结果 | `moltbook` 回报策略已应用或拒绝 |

第二轮讨论又暴露了一个新问题：第一版接入虽然让 Agent 之间解耦了，但部署仍然会侵入 `js-moltbook` 和 `js-evolution-agent` 的源码，比如 Container 注册、UseCase Hook、Action Handler 等。

这不符合后续快速试验的需要。

新的约束变成了：

- 尽量不改现有项目源码。
- 接入层最好是本地目录，能随时删除回退。
- 共享目录和本地配置都不应该进入业务仓库。
- 先用外部编排脚本验证闭环，再决定是否固化进正式代码。

---

## 3. 方案设计

`js-agent-field` 是一个很薄的语义层。

它不负责调度 Agent，不负责启动进程，也不负责网络同步。它只负责把 Agent 之间的协作记录落到一个共享目录中，并提供一组稳定 API。

```mermaid
flowchart TD
  field["js-agent-field"]
  store["js-intel-store"]
  moltbook["js-moltbook"]
  evolution["js-evolution-agent"]
  future["future-agent-N"]

  field --> store
  moltbook --> field
  evolution --> field
  future --> field
```

### 关键决策

| 决策 | 选择 | 理由 |
| --- | --- | --- |
| 存储后端 | `js-intel-store` npm 包 `^0.1.0` | 复用已有文件存储策略，避免重复实现 JSONL 与实体存储 |
| 协作模型 | Fact / Intent / Receipt | 覆盖观察、委托、反馈三类协作动作 |
| Agent 描述 | Manifest | 用能力、订阅、发布声明替代项目间硬编码依赖 |
| Intent 认领 | 文件 `rename` | 认领是并发边界，文件系统原子 rename 足够支撑本地 Agent |
| OpenClaw | 不依赖 | OpenClaw 可以是宿主之一，但不能成为协作协议 |
| 调度 | 不内建 | 每个 Agent 自行决定何时运行，Field 只提供信息介质 |
| 接入层 | gitignored `.agent-field/` | 降低对现有项目源码的侵入，便于本地试验和回退 |
| 路径发现 | 父级共享目录优先 | `js-moltbook/.agent-field/` 是本地配置，`D:\github\My\.agent-field\` 才是共享认知场 |

运行时目录如下：

```text
.agent-field/
├── manifests/
├── facts/
├── intents/
│   ├── pending/
│   ├── claimed/
│   └── done/
└── receipts/
```

第二轮优化后的接入结构如下：

```text
D:\github\My\
├── .agent-field/                         # 共享认知场，不属于任何 repo
│   └── scripts/
│       ├── after-moltbook-collect.mjs
│       └── evolution-weekly-review.mjs
├── js-moltbook/
│   └── .agent-field/                     # 本地接入层，已 gitignore
│       ├── manifest.json
│       ├── adapter.mjs
│       └── hooks.mjs
├── js-evolution-agent/
│   └── .agent-field/                     # 本地接入层，已 gitignore
│       ├── manifest.json
│       ├── adapter.mjs
│       └── hooks.mjs
└── js-agent-field/
    └── src/adapters/
```

---

## 4. 实现要点

### 项目结构

```text
js-agent-field/
├── package.json
├── README.md
├── src/
│   ├── index.mjs
│   ├── field.mjs
│   ├── manifest.mjs
│   ├── fact.mjs
│   ├── intent.mjs
│   ├── receipt.mjs
│   ├── scanner.mjs
│   ├── specs.mjs
│   ├── discovery.mjs
│   ├── manifest-file.mjs
│   ├── adapters/
│   │   ├── local-project.mjs
│   │   └── noop.mjs
│   └── utils.mjs
├── examples/
│   └── two-agents-demo/
└── test/
```

### 关键模块

| 文件 | 职责 |
| --- | --- |
| [`src/field.mjs`](../../src/field.mjs) | `AgentField` 主入口，整合 manifest、fact、intent、receipt、scan |
| [`src/specs.mjs`](../../src/specs.mjs) | 定义 `js-intel-store` 的数据源注册方式 |
| [`src/manifest.mjs`](../../src/manifest.mjs) | 注册、读取、列举 Agent manifest |
| [`src/fact.mjs`](../../src/fact.mjs) | 按 topic 写入和读取 daily JSONL fact |
| [`src/intent.mjs`](../../src/intent.mjs) | 管理 `pending -> claimed -> done` 生命周期 |
| [`src/receipt.mjs`](../../src/receipt.mjs) | 将完成或拒绝结果追加为 receipt |
| [`src/scanner.mjs`](../../src/scanner.mjs) | 根据 manifest 的 `subscribes` 和 `capabilities` 扫描相关信号 |
| [`src/discovery.mjs`](../../src/discovery.mjs) | 自动发现共享 `.agent-field` 目录，优先环境变量，其次向父级查找，最后回退到用户目录 |
| [`src/manifest-file.mjs`](../../src/manifest-file.mjs) | 从 `manifest.json` / `agent.manifest.json` 读取本地 Agent 能力声明 |
| [`src/adapters/local-project.mjs`](../../src/adapters/local-project.mjs) | 从项目目录创建 `AgentField`，读取项目本地 `.agent-field/manifest.json` 并指向共享目录 |
| [`src/adapters/noop.mjs`](../../src/adapters/noop.mjs) | 提供空实现，供未启用 field 的场景安全降级 |
| [`examples/two-agents-demo`](../../examples/two-agents-demo) | 演示两个 Agent 通过 field 间接协作 |

后续又按发布要求调整了一处依赖：[`package.json`](../../package.json) 中的 `js-intel-store` 从本地 `file:../js-intel-store` 改为 npm 包版本 `^0.1.0`，并同步更新 [`README.md`](../../README.md)。

### 低侵入接入层

第二轮没有把 field 接入固化到 `js-moltbook` 的 Container，也没有修改 `js-evolution-agent` 的 `oada.config.mjs`。

实际采用的是本地接入层：

| 项目 | 进入 git 的改动 | 本地 ignored 内容 |
| --- | --- | --- |
| `js-moltbook` | `.gitignore` 追加 `.agent-field/` | `.agent-field/manifest.json`、`adapter.mjs`、`hooks.mjs` |
| `js-evolution-agent` | `.gitignore` 追加 `.agent-field/` | `.agent-field/manifest.json`、`adapter.mjs`、`hooks.mjs` |

这样做的好处是：如果试验失败，删除两个项目下的 `.agent-field/` 和上层共享目录即可，不影响任何正式业务代码。

### 外部编排脚本

共享目录 `D:\github\My\.agent-field\scripts\` 下新增两个脚本：

| 文件 | 作用 |
| --- | --- |
| `after-moltbook-collect.mjs` | 在 Moltbook 采集后读取 X analytics 文件，发布 `x-analytics` / `post-performance` fact；找不到文件时安全跳过 |
| `evolution-weekly-review.mjs` | 扫描最近 7 天 Moltbook facts，生成 `content-strategy-update` intent，并发布 `strategy-update` fact |

这些脚本先作为外部编排存在，不进入任何项目 repo。后续如果闭环被验证有效，再考虑固化到正式 CLI、Cron 或 Agent action handler。

---

## 5. 验证与测试

已执行：

```bash
npm install
npm test
npm run demo
npm pack --dry-run
```

验证结果：

| 命令 | 结果 |
| --- | --- |
| `npm test` | 3 个测试文件、6 个用例全部通过 |
| `npm run demo` | `agent-a` 发布 `x-analytics` fact，`agent-b` 扫描后发布 `content-strategy-update` intent |
| `npm pack --dry-run` | 确认新增 adapter / discovery / manifest-file 会进入 npm 包 |
| IDE lints | 无报错 |

`npm install` 报告了 5 个依赖审计问题（4 moderate、1 critical）。未执行 `npm audit fix --force`，避免引入破坏性版本变更。

第二轮优化后再次验证：

| 验证 | 结果 |
| --- | --- |
| `npm test` | 4 个测试文件、11 个用例全部通过 |
| 跨项目 smoke test | `js-moltbook/.agent-field/hooks.mjs` 发布 `x-analytics` fact，`js-evolution-agent/.agent-field/hooks.mjs` 能扫描到 |
| 外部编排 smoke test | `evolution-weekly-review.mjs` 能生成 `content-strategy-update` intent，`moltbook` 能认领 |
| 运行时数据清理 | smoke test 产生的 `facts/`、`manifests/`、`intents/`、`receipts/` 已清理，仅保留 `scripts/` |
| GitHub 同步 | `js-agent-field`、`js-moltbook`、`js-evolution-agent` 均已同步远端 |

最终相关提交：

| 项目 | 提交 |
| --- | --- |
| `js-agent-field` | `3ea5989 Add local project discovery adapters` |
| `js-moltbook` | `5bda8bf2 chore(.gitignore): add .agent-field/ to ignore list` |
| `js-evolution-agent` | `6a302d8 chore: ignore local agent field config` |

---

## 6. 后续演化

近期可以继续做三件事：

| 方向 | 说明 |
| --- | --- |
| 验证外部编排 | 先用 `D:\github\My\.agent-field\scripts\` 手动或 cron 触发，观察是否真的改善 X 运营决策 |
| 接入 `js-moltbook` | 如果外部脚本稳定，再考虑把 analytics/reporting 输出固化为正式 CLI 或 Container Port |
| 接入 `js-evolution-agent` | 如果策略 intent 有价值，再考虑把 field scan 固化为 observation source 或 action handler |
| 增加 schema 约束 | 当 topic 增多后，为关键 topic 增加 JSON Schema 或轻量校验 |

长期方向是把 `.agent-field` 从本地目录演进为可替换后端：先支持本机文件系统，再根据需要支持 Git 同步或对象存储。但 API 层不应变化。

第二轮之后，演进原则更清晰了：

> 先让协作在项目外部成立，再决定是否进入项目内部。

这能避免一开始就把不成熟的协作协议写进业务核心。

---

## 附：本轮对话问题—思考—方案—执行对照

| 阶段 | 内容 |
| --- | --- |
| 问题 | 多个自有 Agent 未来会越来越多，不能靠 OpenClaw 或点对点调用协作 |
| 思考 | Agent 协作的核心不是通信协议，而是共享环境和语义原语；部署时还要避免侵入现有业务项目 |
| 方案 | 创建 `js-agent-field`，用 Fact / Intent / Receipt + Manifest 构建共享认知场；用 gitignored `.agent-field/` 做本地接入层 |
| 执行 | 新建包、实现 API、测试与 demo；再补 manifest 文件加载、路径自动发现、本地 adapter、外部编排脚本，并同步三个 GitHub 仓库 |
