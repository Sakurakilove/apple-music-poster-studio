# Sonora — Apple Music 风格歌曲平面海报工作室

Apple Music 风格歌曲平面海报生成网站，基于 React + TypeScript + 原生 Canvas 2D 高清渲染引擎打造。

## 核心特性

- **自动读取歌曲信息**：
  - 实时搜索 Apple Music / iTunes 曲库，自动拉取歌名、歌手、专辑、发行年份、时长与 `1000×1000` 高清封面。
  - 支持直接粘贴 `music.apple.com` 歌曲或专辑链接解析。
  - 支持拖入本地 `MP3 / M4A / FLAC` 音频文件，纯前端读取 ID3v2 / MP4 标签与内嵌封面、歌词。
- **歌词显示与焦点高亮**：自动从 LRCLIB 获取歌词，支持自由编辑、粘贴，以及逐行点击高亮（Apple Music 焦点发光效果）。
- **六套平面设计模板**：流体玻璃（Apple Music Glass）、瑞士网格（Swiss Editorial）、黑胶封套（Vinyl Sleeve）、大字歌词（Lyric Kinetic）、美术馆画框（Gallery Print）、音轨票根（Soundwave Ticket）。
- **多画幅与一键导出**：支持 `3:4`、`9:16`、`1:1`、`4:3` 四种画幅比例，支持一键导出高清 PNG / JPG 以及一键复制到剪贴板。

## GitHub Actions 自动编译与部署

本项目已配置 `.github/workflows/build-and-deploy.yml`，推送到 `main` 分支后自动执行：
1. `npm install` 安装依赖
2. `npm run typecheck` TypeScript 严格类型检查
3. `npm run build` Vite 生产构建
4. 自动上传 `sonora-poster-studio-dist` 构建产物并部署到 GitHub Pages（在仓库 `Settings → Pages → Source` 选择 **GitHub Actions** 即可在线访问）。
