#!/usr/bin/env bash
# ============================================================================
# upload-to-github.sh — 一键把 MiniUnity 上传到你的 GitHub 账号
# ----------------------------------------------------------------------------
# 前置条件：本机已安装并登录 GitHub CLI
#   - 安装: https://cli.github.com/
#   - 登录: gh auth login
#
# 用法: 在项目根目录执行  ./scripts/upload-to-github.sh
# ============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

REPO="mini-unity"
DESC="开源、轻量、跨平台的 Unity 风格 3D 游戏引擎 —— 仿 Unity 编辑器 UI、自研组件系统、可导出独立游戏并打包手机 App（Three.js + MIT）"

echo "🚀 准备上传 MiniUnity 到 GitHub"
echo ""

# ---------- 1. 检查 gh CLI ----------
if ! command -v gh >/dev/null 2>&1; then
  echo "❌ 未安装 GitHub CLI。请先安装: https://cli.github.com/"
  exit 1
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "❌ GitHub CLI 未登录。请先执行: gh auth login"
  exit 1
fi
echo "✅ GitHub CLI 已登录: $(gh api user --jq .login)"

# ---------- 2. 检查仓库是否已存在 ----------
if gh repo view "$REPO" >/dev/null 2>&1; then
  echo "ℹ️  仓库 $REPO 已存在，将推送到该仓库"
  REMOTE_EXISTS=true
else
  REMOTE_EXISTS=false
fi

# ---------- 3. 初始化本地 git ----------
if [ ! -d .git ]; then
  git init -q
  echo "✅ 已初始化 git 仓库"
fi
git add .
git -c user.name="$(gh api user --jq .login)" \
    -c user.email="$(gh api user --jq .email 2>/dev/null || echo "$(gh api user --jq .login)@users.noreply.github.com")" \
    commit -q -m "Initial commit: MiniUnity - 开源轻量 3D 游戏引擎" || echo "ℹ️  没有新的改动需要提交"
git branch -M main

# ---------- 4. 创建并推送 / 直接推送 ----------
if [ "$REMOTE_EXISTS" = false ]; then
  echo "📦 创建公开仓库并推送..."
  gh repo create "$REPO" --public --description "$DESC" --source=. --remote=origin --push
else
  if ! git remote get-url origin >/dev/null 2>&1; then
    git remote add origin "https://github.com/$(gh api user --jq .login)/$REPO.git"
  fi
  echo "📤 推送到已有仓库..."
  git push -u origin main
fi

echo ""
echo "✅ 上传完成！"
echo "🔗 https://github.com/$(gh api user --jq .login)/$REPO"
