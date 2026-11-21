# KMNZ

**KMNZ 资料与音乐索引网站**

基于 React、TypeScript 和 Vite 构建，收录 KMNZ 成员资料、音乐作品及相关视频资源。

**在线访问：** [KMNZ Official Fan Index](https://thesuiseicomet.github.io/KMNZ/)

---

## 项目结构

```text
KMNZ/
├── KMNZ2.0/                 # 当前版本
│   ├── src/                 # 网站源码
│   ├── public/              # 静态资源
│   ├── admin/               # 本地音乐管理工具
│   └── README.md            # 版本说明与开发文档
│
├── KMNZ1.0/                 # 旧版网站归档
│
└── .github/
    └── workflows/
        ├── deploy-pages.yml # GitHub Pages 自动部署
        └── discover-music.yml # 音乐候选发现
```

### 版本说明

| 版本 | 说明 |
|---|---|
| **KMNZ 2.0** | 当前开发及正式部署版本 |
| KMNZ 1.0 | 旧版 HTML / CSS / JavaScript 网站，仅作历史归档 |

旧版不参与当前网站构建，根目录也不再承担静态页面发布任务。

---

## 本地运行

**环境要求：** Node.js 22

```bash
cd KMNZ2.0
npm ci
npm run dev
```

生产构建与本地预览：

```bash
npm run build
npm run preview
```

---

## 部署

网站通过 **GitHub Actions + GitHub Pages** 自动部署。

- 构建目录：`KMNZ2.0/`
- 部署基础路径：`/KMNZ/`
- 发布目录：`KMNZ2.0/dist/`
- 部署工作流：`.github/workflows/deploy-pages.yml`

仅发布 2.0 的生产构建产物。

---

## 开发文档

| 文档 | 内容 |
|---|---|
| [KMNZ 2.0 README](KMNZ2.0/README.md) | 项目架构、功能及开发说明 |
| [File Map](KMNZ2.0/filemap.md) | 源码文件位置速查 |
| [Music Discovery](KMNZ2.0/docs/music-discovery.md) | 音乐发现与审核流程 |

---

## 内容说明

本站提供 KMNZ 成员资料、音乐作品及相关视频的索引。

音乐通过 YouTube、Spotify 等平台的官方嵌入或链接访问，不托管音频文件。
