# dfly 开发文档

版本：v1.0 · 依据：`docs/design.md`

## 1. 开发环境

| 项 | 要求 | 本机实测 |
|---|---|---|
| Node | 20+（ES Modules） | 26.12.1 |
| npm | 10+ | 12.2.2 |
| 浏览器 | 支持 WebGL 最佳 | 本机无浏览器（见 `docs/testing.md`） |
| Python | 不需要 | — |

无运行时依赖。`jsdom` 仅作为 devDependency 用于 DOM 级检查，不进入部署产物。
若 npm 镜像拒绝远程包（`EALLOWREMOTE`），使用
`npm install --registry=https://registry.npmjs.org/`。

## 2. 目录结构

```
dfly/
├── public/                    ← 部署到 Cloudflare Pages 的全部内容
│   ├── index.html
│   ├── css/app.css
│   ├── js/{errors.js, app.js, scene3d.js, drone3d.js, palette.js}
│   ├── data/drones.json       由 scripts/build-data.mjs 生成
│   ├── vendor/three.module.min.js
│   └── _headers
├── scripts/
│   ├── build-data.mjs         生成 public/data/drones.json
│   └── serve.mjs              本地静态预览（零依赖）
├── tests/
│   ├── check_data.mjs         数据结构与参数合法性
│   ├── check_drone3d.mjs      场景图与拆解（Node，无 GPU）
│   ├── check_site.mjs         部署形态（相对路径、无内联脚本、Pages 配置）
│   ├── check_serve.mjs        预览服务器按浏览器方式请求（含目录穿越防护）
│   └── check_dom.mjs          jsdom 驱动真实页面
├── docs/{design.md, development.md, deploy.md, testing.md}
├── wrangler.toml              Pages 配置（pages_build_output_dir = "./public"）
├── package.json
├── .gitignore
└── README.md
```

## 3. 分阶段实施（每阶段一次提交并推送）

| 阶段 | 内容 | 提交信息 |
|---|---|---|
| 1 | 设计、开发、测试计划、部署架构文档 | `docs: 项目设计与 Cloudflare 部署架构` |
| 2 | 数据生成 + 场景图模块 + 数据/场景图检查 | `feat: 无人机数据与 3D 场景图模块` |
| 3 | 前端页面、交互、Pages 配置 + DOM 检查 | `feat: 前端拆解图与类别切换` |
| 4 | 全量检查、回填测试结果、README | `docs: 测试结果与 README` |

## 4. 模块实现要点

### 4.1 `scripts/build-data.mjs`

- 用辅助函数 `part(...)` 生成部件行；机臂、电机、桨叶等重复结构用角度循环生成。
- 输出 `public/data/drones.json`，并打印每架的部件数。
- 数据是唯一真源：改结构只改这个脚本，然后重新生成。

### 4.2 `public/js/drone3d.js`（纯函数）

- 所有函数把 THREE 命名空间作为参数传入、不碰 DOM，因此可在 Node 中验证。
- `buildDrone(THREE, drone)` → `{ root, parts: Map(id → { part, object, materials, base, explode, stage }) }`。
- `buildPart(THREE, part)`：按 `shape.type` 构建 box / cylinder / sphere / cone / torus / prop，
  其中 `prop` 是桨毂加桨叶的组合。
- `stageProgress(stage, e)` 与 `applyExplode(model, e)`：按阶段窗口与 smoothstep 计算位移。
- `highlightPart(model, partId)`：选中部件加自发光，其余恢复。
- `getPart(model, partId)`：供标签与拾取使用。

### 4.3 `public/js/scene3d.js`

- 动态 `import('../vendor/three.module.min.js')`；导入失败或 WebGL 不可用时抛错，由 `app.js` 捕获并降级。
- 自实现轨道控制（拖拽旋转、滚轮缩放）、raycast 拾取（沿父链找 `userData.partId`）、HTML 标签投影。

### 4.4 `public/js/app.js`

- 状态：`data / category / drone / explode / selected / labels / webglError`。
- 类别切换 → 重建场景、重置拆解与选中、刷新列表与面板。
- 3D 失败时保留全部数据 UI（列表、面板、类别切换），顶部横幅说明原因。
- 暴露 `window.__dfly`（状态与动作）供自动化检查使用。

## 5. 约定

- 资源全部相对路径；禁止内联脚本；禁止 CDN。
- 提交信息用 Conventional Commits；每阶段一次提交并推送。
- 派生数据（拆解位置）实时计算，不落盘。

## 6. 调试与常见问题

| 现象 | 排查 |
|---|---|
| 页面空白、控制台报模块错误 | 确认通过 HTTP 访问（`npm start`）；`file://` 下 ES Module 会被浏览器拦截 |
| 3D 区域空白 | 看横幅是否提示 WebGL 不可用；数据 UI 仍可用 |
| 数据没更新 | 重新运行 `node scripts/build-data.mjs` |
| 部署后 404 | 确认执行的是 `wrangler pages deploy ./public`，且配置里 `pages_build_output_dir = "./public"` |
