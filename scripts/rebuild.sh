#!/usr/bin/env bash
# ============================================================================
# rebuild.sh — 从源码重新生成两个交付物
#   1. MiniUnity-standalone.html  （单文件编辑器，双击即用）
#   2. js/player/PlayerBundle.js  （导出游戏用的运行时字符串）
# ----------------------------------------------------------------------------
# 用法: ./scripts/rebuild.sh
# 依赖: esbuild（放到 PATH，或设置 ESBUILD 环境变量指向其路径）
# ============================================================================
set -e
cd "$(dirname "$0")/.."

ESBUILD="${ESBUILD:-esbuild}"
if ! command -v "$ESBUILD" >/dev/null 2>&1 && [ ! -x "$ESBUILD" ]; then
  echo "❌ 找不到 esbuild。请安装: npm i -g esbuild，或设置 ESBUILD=/path/to/esbuild"
  exit 1
fi

ALIAS=(
  "--alias:three=./vendor/three/three.module.js"
  "--alias:three/addons/controls/OrbitControls.js=./vendor/three/controls/OrbitControls.js"
  "--alias:three/addons/controls/TransformControls.js=./vendor/three/controls/TransformControls.js"
)

echo "🎮 [1/4] 打包游戏运行时 Player ..."
"$ESBUILD" js/player/Player.js --bundle --format=iife --outfile=/tmp/mu-player-bundle.js "${ALIAS[@]}" --log-level=warning

echo "📦 [2/4] 生成 PlayerBundle.js 字符串模块 ..."
python3 - <<'PY'
import json
bundle = open('/tmp/mu-player-bundle.js', encoding='utf-8').read()
s = json.dumps(bundle, ensure_ascii=False).replace('\u2028','\\u2028').replace('\u2029','\\u2029')
out = '// 由 scripts/rebuild.sh 自动生成，请勿手动编辑\n'
out += 'export const PLAYER_BUNDLE = ' + s + ';\n'
open('js/player/PlayerBundle.js','w',encoding='utf-8').write(out)
print('   PlayerBundle.js:', round(len(out)/1024,1),'KB')
PY

echo "🔨 [3/4] 打包编辑器主程序 ..."
"$ESBUILD" js/main.js --bundle --format=iife --outfile=/tmp/mu-editor-bundle.js "${ALIAS[@]}" --log-level=warning

echo "📄 [4/4] 组装单文件 HTML ..."
python3 - <<'PY'
import re
html = open('index.html', encoding='utf-8').read()
css1 = open('css/editor.css', encoding='utf-8').read()
css2 = open('css/panels.css', encoding='utf-8').read()
bundle = open('/tmp/mu-editor-bundle.js', encoding='utf-8').read()
# 关键：转义 <!-- 与 -->，否则浏览器进入脚本转义状态吞掉 </script>
bundle = bundle.replace('<!--', '\\x3c!--').replace('-->', '--\\x3e')

html = re.sub(r'\s*<link rel="stylesheet" href="\./css/editor\.css">', lambda m: '', html)
html = re.sub(r'\s*<link rel="stylesheet" href="\./css/panels\.css">', lambda m: '', html)
style = '<style>\n/* editor.css */\n' + css1 + '\n/* panels.css */\n' + css2 + '\n</style>'
html = html.replace('</head>', '  ' + style + '\n</head>', 1)
html = re.sub(r'\s*<script type="importmap">.*?</script>', lambda m: '', html, flags=re.S)
script = '<script>\n' + bundle + '\n</script>'
html = re.sub(r'\s*<script type="module" src="\./js/main\.js"></script>', lambda m: '  ' + script, html, count=1)
open('MiniUnity-standalone.html','w',encoding='utf-8').write(html)
import os
print('   MiniUnity-standalone.html:', round(os.path.getsize('MiniUnity-standalone.html')/1024,1),'KB')
PY

echo ""
echo "✅ 构建完成！"
echo "   • MiniUnity-standalone.html — 单文件编辑器"
echo "   • js/player/PlayerBundle.js — 游戏导出运行时"
