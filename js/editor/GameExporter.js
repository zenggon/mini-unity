/**
 * GameExporter.js — 把当前场景导出为独立可玩的游戏 HTML
 * ---------------------------------------------------------------
 * Player 运行时已由 esbuild 预打包为字符串常量（PlayerBundle.js），
 * 导出时把场景 JSON + 运行时 bundle 拼成一个自包含 game.html。
 * 全程在浏览器内完成，file:// 单文件版同样可用，无需服务器 / 联网。
 */
import { PLAYER_BUNDLE } from '../player/PlayerBundle.js';

/** HTML 转义：防止场景名称/JSON 中的特殊字符破坏 script 标签
 *  注意：这里不直接写 '<!--' 字面量，否则本文件被内联进 <script> 时，
 *  浏览器会把 <!-- 当作脚本转义状态起点，吞掉后续的 </script> 闭合标签。
 *  用字符串拼接构造，避开源码中出现裸的 <!-- 序列。 */
function escapeForScript(text) {
  const openComment = '<' + '!--';
  return String(text)
    .replace(/<\/script/gi, '<\\/script')
    .split(openComment).join('<' + '\\!--');
}

/** 生成独立游戏 HTML 字符串 */
export function buildGameHTML(scene) {
  const sceneData = scene.toJSON();
  const sceneJSON = escapeForScript(JSON.stringify(sceneData));
  const title = escapeForScript(sceneData.name || 'MiniUnity Game');

  // bundle 中含大量代码，同样转义以防其中的字面量提前闭合 script 标签
  const playerCode = escapeForScript(PLAYER_BUNDLE);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#12141a">
<title>${title}</title>
</head>
<body>
<script>window.__GAME_SCENE__ = ${sceneJSON};</script>
<script>${playerCode}</script>
</body>
</html>`;
}

/** 触发浏览器下载 */
export function downloadGame(scene) {
  const html = buildGameHTML(scene);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const name = (scene.name || 'game').replace(/[\\/:*?"<>|]/g, '_');
  a.download = name + '.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { bytes: html.length, filename: a.download };
}

/** 供测试/调试：返回生成的 HTML 大小 */
export function getGameHTMLSize(scene) {
  return buildGameHTML(scene).length;
}
