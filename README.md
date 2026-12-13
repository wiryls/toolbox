# Toolbox

浏览器里跑的小工具集合：纯静态、无构建、无依赖。
站点 <https://wiryls.github.io/toolbox/>，打开即用。

## 工具

- **[Token 查看器](token-viewer/)** — 查看文本在当前分词器下的 token 边界、ID 与 UTF-8 字节，
  可导入本地 `tokenizer.json`。

## 开发

每个工具一个目录，入口固定为 `<工具>/index.html`，内部资源一律用相对路径：

```
index.html       首页，卡片由 tools.js 渲染，不手改
tools.js         工具清单：slug / name / desc / needsServer
token-viewer/    工具本体（index.html + src/ + vendor/）
```

新增工具：

1. 建 `my-tool/`，写 `my-tool/index.html`。
2. 在 `tools.js` 追加 `{ slug: "my-tool", name: "…", desc: "一句话" }`，数组顺序即首页顺序。
3. 用了 ES module、Worker 或 fetch 的工具补 `needsServer: true`，这类工具不能走 `file://`。
4. 同步本文件「工具」一节。

本地调试（浏览器不允许 `file://` 加载 module 与 Worker，一律走 HTTP）：

```bash
uv run --no-project --python 3.13 python -m http.server 8000
# 或任意静态服务器，然后访问 http://127.0.0.1:8000/
```

样式：设计变量（`--paper`、`--accent`、`--radius` 等）以 `token-viewer/src/styles.css` 为准，
首页 `index.html` 内联了一份副本，改配色时两处同步。

## 许可

MIT，见 [LICENSE](LICENSE)。第三方组件的许可全文保留在 `token-viewer/vendor/` 各目录内
（CodeMirror 为 MIT，Hugging Face Tokenizers.js 为 Apache-2.0，DeepSeek tokenizer 为 MIT）。
