# Token 查看器 / Token Viewer

## Browser

From this directory, serve the static files and open <http://127.0.0.1:8000/>
in a modern browser with JavaScript enabled. Python only serves files here;
tokenization runs entirely in JavaScript.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

The editor marks token boundaries as you type. Hover over text or a mark to see
its token ID and UTF-8 bytes; click a mark to pin the details. The target icon
jumps back to the pinned token. The top-right controls switch between Chinese
and English and between light and dark themes. The theme follows your system
until you choose one; the browser remembers your choices.

- Click the tokenizer name to load a local Hugging Face ByteLevel BPE `tokenizer.json`. The
  tokenizer must preserve the input bytes to show boundaries. **恢复默认**
  switches back to DeepSeek without clearing the editor.
- **复制分词结果** adds the chosen delimiter after each token (`|` by default).
  The delimiter’s first character and the escape character are escaped in the
  source text with `\` (or `~` if the delimiter starts with `\`). Boundaries
  inside one visible character are shown after it, so emoji and combining marks
  remain intact. Normal selection and copy gives the original editor text.

Input and imported files stay in the browser. For static hosting, keep
`index.html`, `src/`, and `vendor/` in the same relative layout.
The test file `src/tokenizer.test.mjs` is not needed for hosting.

The [bundled tokenizer](vendor/deepseek-v4.1-flash-1017/tokenizer.json) is an
unmodified copy from [DeepSeek-V4.1-Flash-1017 on Hugging Face](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1017/blob/08c8657f02291e11b6f6b63e0e16014f8e748518/tokenizer.json).
Its [upstream MIT license](vendor/deepseek-v4.1-flash-1017/LICENSE) is included
alongside it. The CodeMirror and Hugging Face Tokenizers.js licenses are also
in `vendor/`.

## JavaScript API

The web interface and scripts share the same JS core. Load the bundled or a
compatible `tokenizer.json`, pass its parsed contents to `makeTokenizer` from
`src/tokenizer.mjs`, and reuse that instance with `analyze(tokenizer, text)`.
It returns token counts, IDs,
bytes, and boundary groups. Pass the groups to `formatSplit` from
`src/format-split.mjs` to produce the delimited text.

Use Node.js (read the JSON with `node:fs`) or a browser (load it with `fetch`).

## Checks

```bash
node --test src/tokenizer.test.mjs
```

The checks cover byte alignment, copy formatting, and that incremental
DeepSeek analysis matches whole-text tokenization at line breaks. Imported
models use whole-text tokenization because the safe split points are specific
to the bundled model.
