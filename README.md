# Toolbox

浏览器里跑的静态工具集合（数据留存于浏览器本地）

在线使用：<https://wiryls.github.io/toolbox/>

## 工具

- [Token 查看器](https://wiryls.github.io/toolbox/token-viewer/)：查看 token 边界、ID 与 UTF-8 字节，可导入本地 `tokenizer.json`。

## 开发

1. 创建 `<slug>/index.html`，注意确保使用相对路径。
2. 更新 `tools.js`，追加一项：`slug` 填目录名，`name` 和 `desc` 各写 `zh-CN` 与 `en`。

> 备注：
>
> - 主题与语言参考 `localStorage` 的 `prompt-tokens.theme`、`prompt-tokens.language`
> - 配色沿用 `token-viewer/src/styles.css` 的设计变量。

## 测试

浏览器不允许 `file://` 加载 module 和 Worker，需要开启静态服务器，例如：

```bash
uv run --no-project --python 3.13 python -m http.server 8000 --bind 127.0.0.1
```

然后打开 <http://127.0.0.1:8000/>。

## 许可

MIT，见 [LICENSE](LICENSE)。第三方组件的许可全文在 `token-viewer/vendor/`。
