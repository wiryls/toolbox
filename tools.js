// 工具索引。新增工具时在这里加一行，顺序即首页展示顺序。
// needsServer: 用了 ES module / Worker / fetch 的工具，只能通过 HTTP 打开（file:// 会失败）。
window.TOOLS = [
  {
    slug: "token-viewer",
    name: "Token 查看器",
    desc: "查看文本在当前分词器下的 token 边界、ID 与 UTF-8 字节，可导入本地 tokenizer.json。",
    needsServer: true,
  },
];
