# Token 查看器

在浏览器里查看 token 边界、ID 和 UTF-8 字节。

## 用法

浏览器不允许 `file://` 加载 module 和 Worker，要在本目录起静态服务器：

```bash
uv run --no-project --python 3.13 python -m http.server 8000 --bind 127.0.0.1
```

然后打开 <http://127.0.0.1:8000/>。

- 输入或粘贴文本，边界随输入标出。悬停查看某个 token 的 ID 和字节，点击刻度固定。
- 点击分词器名称可导入本地的 Hugging Face BPE `tokenizer.json`（ByteLevel 预分词），它必须能还原原文的字节；**恢复默认**切回 DeepSeek。
- **复制分词结果**会复制在每个 token 后加上分隔符（默认 `|`）的文本；正常复制得到的是原文。

输入和导入的文件都留在浏览器里。

## JavaScript API

`src/tokenizer.mjs` 的 `makeTokenizer(config)` 接收解析后的 `tokenizer.json`；`analyze(tokenizer, text)` 返回 token 数、ID、字节和边界分组，token 无法还原原文字节时 `groups` 为 `null`。`src/format-split.mjs` 的 `formatSplit(text, groups, delimiter)` 返回带分隔符的文本。Node 和浏览器里都能用。

## 检查

```bash
node --test src/tokenizer.test.mjs
```

## 许可

`vendor/` 里保留了各第三方组件的许可全文：

- [DeepSeek-V4.1-Flash-1017 的 `tokenizer.json`](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1017/blob/08c8657f02291e11b6f6b63e0e16014f8e748518/tokenizer.json)：内置分词器，原样副本，MIT
- CodeMirror：MIT
- Hugging Face Tokenizers.js：Apache-2.0
