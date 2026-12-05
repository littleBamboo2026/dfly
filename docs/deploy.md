# dfly 部署架构决策：→ Cloudflare

日期：2026-12-04 · 状态：已确认（部署本身未执行，见 §8）

## 1. 现状（已核实）

- 运行时与语言：浏览器端 ES Modules + Three.js r160；**没有服务端代码**。
- 第三方依赖：仅 three.js（已本地 vendored）与开发期的 jsdom（不进入部署产物）。
- 状态存储：无。数据是构建期生成的 `data/drones.json` 静态文件。
- 长任务或后台任务：无。
- 原生或二进制依赖：无。

## 2. 运行时需求 vs Cloudflare 能力

| 需求 | 现状 | Cloudflare 能否满足 | 依据 |
|---|---|---|---|
| 静态资源分发 | HTML / CSS / JS / JSON / 一个约 0.7 MB 的库 | 能 | Pages 静态托管 |
| 3D 渲染 | 浏览器 WebGL | 能（客户端） | 与平台无关 |
| 服务端 API | 不需要 | — | 数据可作为文件发布 |
| 关系型数据 | 不需要 | — | 无写入、无查询 |
| 密钥 | 不需要 | — | 站点无私有数据 |

## 3. 目标选型

**Cloudflare Pages（纯静态）**，产物目录 `public/`：

```bash
npx wrangler pages deploy ./public --project-name=dfly
```

理由：站点没有服务端状态与写入需求，引入 Workers 或 D1 只会增加迁移、额度与运维成本；
Pages 自带预览部署与一键回滚。

放弃的方案：

- **Workers + D1**：没有需要服务端读写的数据，D1 迁移与额度管理是净成本。
- **cloudflared 隧道**：要求本机常开，不适合公开站点。
- **Containers**：过重，且本项目没有 Python 或原生依赖。

## 4. 改造点（相对"有后端"的常见做法）

1. 数据以 JSON 随站点发布，不走 `/api`。
2. 页面内资源全部相对路径，部署到任意域名或子路径都能工作。
3. 不使用内联脚本，便于在 `_headers` 中配置严格 CSP（`script-src 'self'`）。
4. Three.js 本地 vendored，不依赖 CDN（同时满足 CSP 与离线使用）。
5. 拆解位移等派生数据在浏览器实时计算，不落盘。

## 5. 契约保持

前端不依赖任何 `/api` 接口；`data/drones.json` 的结构由 `scripts/build-data.mjs` 保证，
`docs/design.md` §4 是唯一数据契约。

## 6. 风险与限制

- 数据文件公开可读：站点不得放入任何私有数据。
- 无服务端校验：类别 id、部件 id 由前端校验。
- WebGL 不可用时没有 3D 画面，只有数据 UI（见 `docs/design.md` US6）。
- 免费额度：部署前确认当前的单文件大小、文件数与构建次数上限（three.js 约 0.7 MB）。

## 7. 部署与验证

授权：使用最小权限 API Token（Account > Cloudflare Pages: Edit，Account Settings: Read），
通过环境变量注入；不要使用账号密码。`wrangler login` 需要浏览器，无头机器只能走 Token。

```bash
export CLOUDFLARE_API_TOKEN=...     # 不要写进仓库
export CLOUDFLARE_ACCOUNT_ID=...
npx wrangler pages project create dfly --production-branch=main   # wrangler 4.x 不会自动建项目
npx wrangler pages deploy ./public --project-name=dfly
```

### 已部署（2026-12-05）

- 项目 `dfly`，生产分支 `main`，项目域名 **https://dfly-8zs.pages.dev**
- 每次部署另有独立地址（例如 `https://e61c264c.dfly-8zs.pages.dev`）

用部署域名实测的结果：

| 检查 | 结果 |
|---|---|
| `/` | 200，`text/html` |
| `/css/app.css`、`/js/errors.js`、`/js/app.js`、`/js/drone3d.js`、`/js/palette.js`、`/js/scene3d.js` | 200，类型正确 |
| `/data/drones.json` | 200，5 个类别、117 个部件 |
| `/vendor/three.module.min.js` | 200，670 681 B |
| `_headers` 是否生效 | CSP、`X-Content-Type-Options`、`Referrer-Policy`、`X-Frame-Options` 均在响应中；`/vendor/*` 一年 immutable、`/data/*` 300 秒、HTML 每次校验 |
| 未知路径 | 404（站点自带 `public/404.html`；没有它时 Pages 会静默回落到 `index.html` 并返回 200） |

## 8. 未验证项

- **真实浏览器中的 3D 渲染与点选**：本机没有浏览器，部署后只做了 HTTP 层验证；
  场景图、拆解与交互逻辑由 `npm test` 在 Node 与 jsdom 中验证。
- **自定义域名**：未绑定，当前使用 `pages.dev` 子域。
