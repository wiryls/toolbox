# Toolbox

纯静态的浏览器小工具集合。每个工具是一个独立目录，没有构建步骤、没有运行时依赖、没有后端：
克隆下来双击 `index.html` 就能用，也可以原样部署到任意静态托管。

## 目录结构

```
.
├── index.html          # 工具导航首页（唯一需要手工维护的清单）
├── 404.html            # 404 页（根路径绝对链接，仅供部署后使用）
├── assets/base.css     # 设计变量 + 极简重置，所有页面共用
├── scripts/check.sh    # 校验导航与工具目录一致
├── .github/workflows/  # CI：推送时跑上面的校验
├── timestamp/          # 示例工具：时间戳转换
│   ├── index.html      # 入口
│   ├── style.css       # 该工具自有布局
│   └── script.js       # 该工具逻辑
└── .nojekyll           # 关闭 GitHub Pages 的 Jekyll 处理
```

## 约定

- **零构建**：不引入打包器、npm 依赖、CDN 资源。新增工具只是新增目录和文件。
- **目录名使用 kebab-case**，入口固定为 `<工具>/index.html`。
- **站内链接写完整文件名**（`timestamp/index.html`、`../index.html`），不要写成 `timestamp/`。
  后者在 `file://` 下会退化成目录列表，破坏"双击即用"。
- **样式**：颜色、字体、间距、表单控件来自 `assets/base.css` 的 CSS 变量（跟随系统明暗主题）；
  页面专属布局放同目录 `style.css`。不要把单个工具专用样式塞进 `base.css`。
- **脚本**：原生 JS，不使用框架；`<script src="script.js"></script>` 放在 `</body>` 前。
- **纯前端**：计算全部在浏览器内完成，不调用需要密钥或登录态的第三方接口。

## 新增一个工具

1. 建目录与入口 `my-tool/index.html`：复用 `../assets/base.css`，顶部放面包屑
   `<nav class="crumbs"><a href="../index.html">← Toolbox</a></nav>`。
2. 在根 `index.html` 的 `<ul class="tools">` 里加一项 `<li>`，链接写 `my-tool/index.html`。
3. 运行 `bash scripts/check.sh`，确认没有遗漏或悬空链接。

`timestamp/` 就是一个可照抄的例子，也可以直接删掉。

## 本地预览

- 直接双击 `index.html` 即可，页面之间全部用相对路径，不需要服务器。
- 需要 `http://` 环境时（例如验证只在安全上下文可用的剪贴板 API），用任意静态服务器：

  ```bash
  uv run --no-project --python 3.13 python -m http.server 8000
  ```

  剪贴板 API 需要安全上下文：`localhost` 可以，`file://` 不行（此时"复制"按钮会提示复制失败）。

## 部署

GitHub Pages：仓库 Settings → Pages → Source 选择 “Deploy from a branch”，分支 `main`，
目录 `/ (root)`。`.nojekyll` 已就位，无需构建步骤。

## 校验

`bash scripts/check.sh` 检查两件事：

- 每个含 `index.html` 的工具目录都出现在首页导航中；
- 首页导航里的每个工具链接都有对应页面。

CI（`.github/workflows/check.yml`）在每次推送和 PR 时执行同一脚本。
