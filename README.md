# dfly

无人机 **3D 拆解图**：把一架无人机拆开看到每个部件，前端可以切换无人机类别。
按 **Cloudflare Pages 纯静态站点** 设计与实现，没有后端、没有数据库。

线上地址：<https://dfly-8zs.pages.dev>

- 5 类无人机、117 个部件：多旋翼 / 固定翼 / 垂起固定翼 / 穿越机 / 六旋翼
- 拆解分三阶段：最外层（桨叶、护桨、起落架、载荷）→ 中间层（机臂、电机、电池）→ 核心层（外壳、飞控、电调、GPS、天线）
- 点击部件或列表项即可选中并高亮，右侧显示名称、分组、说明与参数
- Three.js 本地 vendored，不依赖 CDN；没有 WebGL 时降级为数据界面（列表 + 详情）

## 快速开始

```bash
cd dfly
npm start                       # 本地预览 http://127.0.0.1:8787
npm run build:data              # 改了 scripts/build-data.mjs 之后重新生成数据
```

## 部署到 Cloudflare

```bash
export CLOUDFLARE_API_TOKEN=...     # 最小权限：Account > Cloudflare Pages: Edit
export CLOUDFLARE_ACCOUNT_ID=...
npx wrangler pages deploy ./public --project-name=dfly
```

部署架构决策、放弃的方案与验证清单见 [`docs/deploy.md`](docs/deploy.md)。

## 目录

```
public/        部署内容：index.html、css、js、data/drones.json、vendor/three.module.min.js、_headers
scripts/       build-data.mjs（生成数据）、serve.mjs（本地预览）
tests/         check_data / check_drone3d / check_site / check_serve / check_dom
docs/          design / development / deploy / testing
wrangler.toml  Cloudflare Pages 配置（pages_build_output_dir = "./public"）
```

## 测试

```bash
npm install     # 安装 jsdom（仅测试需要）
npm test        # 5 个检查脚本，全部通过
```

## 文档

- [项目设计](docs/design.md)
- [开发文档](docs/development.md)
- [Cloudflare 部署架构](docs/deploy.md)
- [测试文档与实测结果](docs/testing.md)
