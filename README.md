# Toolbox

纯静态的浏览器小工具集合：无构建、无依赖、无后端。每个工具一个目录，双击 `index.html`
即可使用，也能原样部署到任意静态托管。

## 结构

```
index.html     导航首页
timestamp/     示例工具：时间戳转换（index.html + style.css + script.js）
.nojekyll      关闭 GitHub Pages 的 Jekyll 处理
```

## 约定

- 一个工具一个目录，入口固定为 `<工具>/index.html`；样式与脚本放同目录，**工具自包含**，
  不跨目录引用文件。
- 站内链接写完整文件名（`timestamp/index.html`、`../index.html`）。写成 `timestamp/`
  这类目录式链接时，`file://` 下会退化成目录列表。
- 原生 HTML/CSS/JS，不引入打包器、npm 依赖或 CDN 资源；计算全在浏览器内完成。

## 新增一个工具

1. 建目录 `my-tool/`，写 `index.html`（顶部放 `<a href="../index.html">← Toolbox</a>`）。
2. 在根 `index.html` 的 `<ul class="tools">` 里加一项 `<li>`，链接写 `my-tool/index.html`。

## 部署

GitHub Pages：Settings → Pages → Source 选 “Deploy from a branch”，`main` / `/ (root)`。
