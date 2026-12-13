#!/usr/bin/env bash
# ============================================================================
# build-game.sh — 把导出的 game.html 生成 Capacitor 手机工程
# ----------------------------------------------------------------------------
# 用法:
#   ./scripts/build-game.sh path/to/game.html [输出目录]
#
# 产物是一个独立的 Capacitor 工程目录（默认 mobile-game/），
# 之后在本机（需 Android Studio / Xcode）执行:
#   cd mobile-game && npm install
#   npx cap add android     # 或 ios
#   npx cap sync
#   npx cap open android    # 在 Android Studio 中编译生成 APK
#
# 注意: 真正的 .apk/.ipa 需要本机安装 Android SDK / Xcode 才能编译签名。
# ============================================================================
set -e

GAME_HTML="$1"
OUT_DIR="${2:-mobile-game}"

if [ -z "$GAME_HTML" ]; then
  echo "❌ 用法: $0 <game.html 路径> [输出目录]"
  echo "   先从 MiniUnity 编辑器点击 Build Game (Ctrl+B) 导出 game.html"
  exit 1
fi
if [ ! -f "$GAME_HTML" ]; then
  echo "❌ 找不到文件: $GAME_HTML"
  exit 1
fi

# 从 game.html 的 <title> 提取游戏名作为 App 名
APP_NAME=$(grep -oPm1 '(?<=<title>)[^<]+' "$GAME_HTML" 2>/dev/null || echo "MiniUnity Game")
APP_NAME="${APP_NAME:-MiniUnity Game}"
APP_ID="com.miniunity.game"

echo "🎮 游戏: $APP_NAME"
echo "📁 输出: $OUT_DIR"

mkdir -p "$OUT_DIR/www"
cp "$GAME_HTML" "$OUT_DIR/www/index.html"

cat > "$OUT_DIR/package.json" <<EOF
{
  "name": "miniunity-mobile-game",
  "version": "1.0.0",
  "description": "Built with MiniUnity Engine",
  "scripts": {
    "add:android": "cap add android",
    "add:ios": "cap add ios",
    "sync": "cap sync",
    "open:android": "cap open android",
    "open:ios": "cap open ios"
  },
  "devDependencies": {
    "@capacitor/cli": "^6.0.0",
    "@capacitor/core": "^6.0.0",
    "@capacitor/android": "^6.0.0",
    "@capacitor/ios": "^6.0.0"
  }
}
EOF

cat > "$OUT_DIR/capacitor.config.json" <<EOF
{
  "appId": "$APP_ID",
  "appName": "$APP_NAME",
  "webDir": "www",
  "server": { "androidScheme": "https" },
  "plugins": {
    "SplashScreen": {
      "launchShowDuration": 0,
      "backgroundColor": "#0e1016"
    }
  }
}
EOF

cat > "$OUT_DIR/README.md" <<EOF
# $APP_NAME

由 MiniUnity Engine 构建的手机游戏工程。

## 生成安装包

本目录的 www/index.html 就是你的游戏（自包含，双击也能玩）。要生成 APK / IPA：

    npm install
    npx cap add android      # 或 npx cap add ios
    npx cap sync
    npx cap open android     # 打开 Android Studio，点 ▶ 编译 APK

- Android 需安装 Android Studio + SDK
- iOS 需在 macOS 上安装 Xcode
- 首次 cap add 只需执行一次，之后改了游戏 HTML 后执行 npx cap sync 即可
EOF

echo ""
echo "✅ 手机工程已生成: $OUT_DIR/"
echo "   游戏入口: $OUT_DIR/www/index.html"
echo ""
echo "下一步（在本机，需 Android SDK / Xcode）:"
echo "   cd $OUT_DIR && npm install && npx cap add android && npx cap open android"
