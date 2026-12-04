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

## 6. 测试结果

（最后阶段回填）

## 7. 结论与遗留问题

（最后阶段回填）
