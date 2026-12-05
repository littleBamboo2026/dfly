# dfly 测试文档

版本：v1.0（计划） · 依据：`docs/design.md` §8 验收标准
结果回填：第 6 节在最后阶段填写实测结果。

## 1. 目的与范围

用可重复的自动化检查验证 A1–A8。范围：数据合法性、场景图与拆解、页面交互、静态部署形态。
不在范围：真实 GPU 浏览器中的渲染画面评审（见 §7）。

## 2. 环境

| 项 | 值 |
|---|---|
| Node | 26.12.1 |
| three.js | r160（`public/vendor/three.module.min.js`） |
| jsdom | devDependency，用于 DOM 级检查 |
| 浏览器 | 本机无浏览器；WebGL 渲染不执行 |

## 3. 策略

| 层级 | 手段 | 覆盖 |
|---|---|---|
| 数据 | Node 读 `public/data/drones.json` | 结构与参数合法性（A1、A2） |
| 场景图 | Node 直接驱动 `public/js/drone3d.js` | 构建、拆解、阶段、高亮（A3、A4、A6） |
| 页面 | jsdom 加载真实 `public/index.html` 与 `app.js` | 类别切换、选中、拆解、面板、3D 失败降级（A5、A6） |
| 部署形态 | 文件与配置检查 | 相对路径、无内联脚本、Pages 配置与 `_headers`（A7） |
| 过程 | `git log` | 分阶段提交并推送（A8） |

## 4. 用例

### 4.1 数据（`tests/check_data.mjs`）

| ID | 验收 | 检查 | 预期 |
|---|---|---|---|
| T01 | A1 | 类别数量与 id 唯一 | 5 类 |
| T02 | A1 | 每类别至少 1 架无人机；每架部件数达到下限 | 通过 |
| T03 | A1 | 部件 id 在机内唯一；`group` 属于约定集合 | 通过 |
| T04 | A2 | 尺寸为正、坐标与拆解向量为有限数、颜色为 `#rrggbb`、stage ∈ 0..3 | 无非法值 |
| T05 | A2 | 每架至少 1 个 stage 0 基准件 | 通过 |

### 4.2 场景图与拆解（`tests/check_drone3d.mjs`）

| ID | 验收 | 检查 | 预期 |
|---|---|---|---|
| T06 | A3 | `buildDrone` 后部件数与数据一致 | 相等 |
| T07 | A3 | `applyExplode(model, 0)` | 所有部件回到装配位置 |
| T08 | A3 | `applyExplode(model, 1)` | 每个 stage > 0 的部件都离开装配位置 |
| T09 | A4 | `stageProgress` 顺序 | 同一 e 下 stage1 ≥ stage2 ≥ stage3 |
| T10 | A4 | 中间值 e = 0.5 | stage1 已接近到位，stage3 尚未移动 |
| T11 | A6 | `highlightPart` | 选中部件材质变化，取消后恢复 |
| T12 | A2 | 所有部件世界坐标为有限数 | 无 NaN |

### 4.3 页面交互（`tests/check_dom.mjs`）

| ID | 验收 | 检查 | 预期 |
|---|---|---|---|
| T13 | A5 | 初始渲染 | 5 个类别按钮，部件列表与机型信息来自数据 |
| T14 | A5 | 切换类别 | 机型名、部件列表、场景部件数随之变化 |
| T15 | A6 | 点击部件列表项 | 选中，面板显示该部件名称、分组、说明 |
| T16 | A3 | 拖动拆解滑块 | `explode` 状态变化，场景部件位置变化 |
| T17 | A5 | "全部拆开""复原" | e = 1 / e = 0 |
| T18 | A7 | 3D 不可用（jsdom） | 横幅提示，列表与面板仍可用，无 JS 报错 |

### 4.4 部署形态与静态服务（`tests/check_site.mjs`、`tests/check_serve.mjs`）

| ID | 验收 | 检查 | 预期 |
|---|---|---|---|
| T19 | A7 | `public/index.html` 的资源引用 | 全部相对路径、无远程 URL，且每个被引用的文件真实存在 |
| T20 | A7 | 脚本标签 | 每个 `<script>` 都带 `src`，没有内联代码 |
| T21 | A7 | `wrangler.toml`、`public/_headers` 与前端源码 | Pages 输出目录为 `./public`；含 CSP 与缓存头；源码无 `/api/` 调用、无远程资源 |
| T23 | A7 | 预览服务器按浏览器方式请求 | `/`、`/data/drones.json`、`/js/app.js`、`/css/app.css`、`/vendor/three.module.min.js` 均为 200；缺失文件 404；目录穿越被拒且不泄露文件 |
| T24 | A7 | 站点自带 404 页面 | `public/404.html` 存在、包含 404 字样且不含脚本（部署后未知路径才不会被静默回落到首页） |

### 4.5 过程

| ID | 验收 | 检查 | 预期 |
|---|---|---|---|
| T22 | A8 | `git log` | 4 个阶段提交各自独立并已推送 |

## 5. 执行方式

```bash
cd dfly
npm install        # 安装 jsdom（仅测试需要）
npm test           # 依次运行 check_data / check_drone3d / check_site / check_serve / check_dom
```

## 6. 测试结果（实测）

**`npm test` → 5 个检查脚本全部通过**（check_data / check_drone3d / check_site / check_serve / check_dom）

| ID | 结果 | 证据 |
|---|---|---|
| T01 | 通过 | `categories: [multirotor, fixedwing, vtol, fpv, hexacopter]` |
| T02 | 通过 | 部件数 27 / 16 / 24 / 20 / 30，均达到各类下限，合计 117 |
| T03–T05 | 通过 | 117 个部件 id 唯一、分组与形状合法、尺寸为正、坐标有限、颜色为 `#rrggbb`、每架都有基准件 |
| T06 | 通过 | 每架场景图部件数与数据一致（27 / 16 / 24 / 20 / 30） |
| T07 | 通过 | `e = 0` 时全部部件回到装配位置 |
| T08 | 通过 | `e = 1` 时可动部件全部到位：26 / 15 / 23 / 19 / 29 个移动，基准件不动 |
| T09–T10 | 通过 | 阶段顺序成立；`e = 0.5` 时 stage 1 已完成、stage 3 尚未开始 |
| T11 | 通过 | 选中部件发光，其余为 0，取消后恢复 |
| T12 | 通过 | 所有部件世界坐标为有限数 |
| T13 | 通过 | 初始：类别 multirotor、机型 quad-photo、列表 27 项、场景图 27 个部件 |
| T14 | 通过 | 切到 fixedwing：机型 fw-mapping、列表 16 项、场景图 16 个部件 |
| T15 | 通过 | 选中 `fuselage`（机身），面板显示名称、分组、说明 |
| T16 | 通过 | 拆解滑块 100%：机头 `z` 由 0.41 移到 0.67 |
| T17 | 通过 | "复原"回到 `e = 0` 并清空选中；"全部拆开"到 `e = 1` |
| T18 | 通过 | 横幅 `3D 视图不可用（Error creating WebGL context.）…`，列表与面板仍可用；`errors.js` 与未处理拒绝均为空 |
| T19–T21 | 通过 | 引用仅 `css/app.css`、`js/errors.js`、`js/app.js`，全部相对路径且文件存在；无内联脚本；`pages_build_output_dir = "./public"`、含 CSP 与缓存头、源码无 `/api/` 调用与远程 URL |
| T23 | 通过 | `/`、`/data/drones.json`、`/js/app.js`、`/css/app.css`、`/vendor/three.module.min.js`、`/_headers` 均 200；`/nope.js` 为 404；三种目录穿越均被拒且未泄露文件 |
| T22 | 通过 | 4 个阶段提交各自独立并已推送，本地与 `origin/main` 一致 |

## 7. 结论与遗留问题

**结论**：A1–A7 全部通过；A8 通过（4 个阶段提交均已推送）。

**遗留问题**

1. **未在真实浏览器中验证 WebGL 渲染**：本机没有浏览器。已验证的是场景图构建、拆解、阶段与高亮（Node）、
   页面交互与 3D 失败降级（jsdom）、静态服务形态（HTTP）。**未验证**的是 `scene3d.js` 里的渲染器、
   轨道控制、raycast 拾取与标签投影。请在有 GPU 的机器上打开页面确认 3D 画面与点选。
2. **未执行 Cloudflare 部署**：没有 API Token，且不接收账号密码。仓库已备好 `wrangler.toml`、
   `public/_headers` 与可直接部署的 `public/`，拿到 Token 后一条命令即可（见 `docs/deploy.md` §7）。
3. **jsdom 28 的 API 变化**：`ResourceLoader` 已移除，改用
   `resources: { interceptors: [requestInterceptor(...)] }`；且 jsdom 是 CommonJS，需从默认导入解构。
4. 部件为通用示意结构、参数为典型值，不是任何真实机型的精确数据。
