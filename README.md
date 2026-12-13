# Toolbox

纯静态的浏览器工具集合：无构建、无依赖、无后端。

```
index.html     导航（内容由 tools.js 渲染，不必改这里）
tools.js       工具索引
token-viewer/  Token 查看器
.nojekyll      GitHub Pages 用
```

## 新增工具

1. 建目录 `my-tool/`，入口固定为 `my-tool/index.html`，资源一律用相对路径。
2. 在 `tools.js` 里加一条 `{ slug, name, desc }`，顺序即展示顺序。

## 本地打开

`index.html` 直接双击即可（无 fetch、无 module）。但用了 ES module / Worker / fetch 的工具
必须走 HTTP，`tools.js` 里标了 `needsServer: true` 的就是这类：

```bash
uv run --no-project --python 3.13 python -m http.server 8000
# 打开 http://127.0.0.1:8000/
```

部署：GitHub Pages，`main` / `/ (root)`。
