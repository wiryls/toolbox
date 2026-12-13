#!/usr/bin/env bash
# 一致性校验：工具目录与首页导航互相覆盖，没有遗漏或悬空链接。
# 用法：scripts/check.sh（CI 或提交前手动跑）
set -euo pipefail

cd "$(dirname "$0")/.."

nav=index.html
fail=0

# 1. 每个含 index.html 的目录都应在首页出现
for slug in $(ls -d */ | sed 's#/$##' | grep -E '^[a-z0-9][a-z0-9-]*$' || true); do
  [ -f "$slug/index.html" ] || continue
  if ! grep -q "href=\"$slug/index.html\"" "$nav"; then
    echo "缺失：$slug/ 未出现在 $nav 的导航中"
    fail=1
  fi
done

# 2. 首页里的每个工具链接都应有对应页面
for slug in $(grep -o 'href="[a-z0-9][a-z0-9-]*/index.html"' "$nav" \
  | sed 's/href="//; s#/index.html"##' | sort -u); do
  if [ ! -f "$slug/index.html" ]; then
    echo "悬空：$nav 链接到 $slug/index.html 但文件不存在"
    fail=1
  fi
done

if [ "$fail" -eq 0 ]; then
  echo "ok：导航与工具目录一致"
fi
exit "$fail"
