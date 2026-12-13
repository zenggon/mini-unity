/**
 * main.js — MiniUnity 编辑器入口
 * 组装引擎核心与各编辑器面板，分发全局命令，绑定快捷键与移动端导航。
 */
import { Scene } from './engine/Scene.js';
import { Application } from './engine/Application.js';
import { Window_EventBus } from './engine/Engine.js';
import {
  Transform, MeshFilter, MeshRenderer, Camera, Light, Rigidbody, Rotator,
} from './engine/Engine.js';
import { SceneView } from './editor/SceneView.js';
import { Hierarchy } from './editor/Hierarchy.js';
import { Inspector } from './editor/Inspector.js';
import { ConsolePanel, ProjectPanel, initBottomTabs } from './editor/Panels.js';
import { Menus } from './editor/Menus.js';
import { History } from './editor/History.js';
import { downloadGame } from './editor/GameExporter.js';

/* ============ 全局编辑器状态 ============ */
const STORAGE_KEY = 'miniunity_scene_v1';
const state = {
  selected: null,
  tool: 'translate',
  viewMode: 'scene',
  setSelected(go) {
    if (this.selected === go) return;
    this.selected = go;
    Window_EventBus.emit('selection:changed', go);
    if (go && window.innerWidth > 820) {
      // 桌面端无需切换面板
    }
  },
};

/* ============ 引擎实例 ============ */
const scene = new Scene('SampleScene');
scene.loadSampleScene();

/* ============ UI 模块 ============ */
const viewport = document.getElementById('viewport');
const sceneView = new SceneView(viewport, scene, state);
const hierarchy = new Hierarchy(scene, state);
const inspector = new Inspector(scene, state);
const consolePanel = new ConsolePanel(state);
const projectPanel = new ProjectPanel(state);
const menus = new Menus();
const history = new History(scene, state);
initBottomTabs();

/* ============ 命令分发 ============ */
function createPrimitive(type, parent = null) {
  const go = scene.CreatePrimitive(type, parent);
  state.setSelected(go);
  Window_EventBus.emit('console:log', { level: 'info', msg: `Created ${type}: ${go.name}` });
  return go;
}
function createEmpty(parent = null) {
  const go = scene.CreateGameObject('GameObject', parent);
  state.setSelected(go);
  return go;
}
function addLight() {
  const go = scene.CreateGameObject('Directional Light');
  const l = go.AddComponent(Light, 'Directional'); l.apply();
  go.transform.localRotation.set(50, -30, 0); go.transform.sync();
  state.setSelected(go);
  return go;
}
function addCamera() {
  const go = scene.CreateGameObject('Main Camera');
  go.AddComponent(Camera);
  go.transform.localPosition.set(0, 3, -8);
  go.transform.sync();
  state.setSelected(go);
  return go;
}
function deleteSelected(go) {
  go = go || state.selected;
  if (!go) return;
  const name = go.name;
  // 同时删除子对象
  scene.Remove(go);
  state.setSelected(null);
  Window_EventBus.emit('console:log', { level: 'warn', msg: `Deleted: ${name}` });
}
function duplicateSelected(go) {
  go = go || state.selected;
  if (!go) return;
  const parentGO = go.transform.parent?.gameObject || null;
  const clone = cloneGameObject(go, parentGO);
  clone.name = go.name + ' (Copy)';
  clone.transform.localPosition.x += 1;
  clone.transform.sync();
  state.setSelected(clone);
  Window_EventBus.emit('console:log', { level: 'info', msg: `Duplicated: ${go.name}` });
}
function cloneGameObject(src, parent) {
  const hasMesh = src.getComponent(MeshFilter);
  let clone;
  if (hasMesh) clone = scene.CreatePrimitive(hasMesh.primitiveType, parent);
  else if (src.getComponent(Light)) { clone = scene.CreateGameObject('Light', parent); const l = clone.AddComponent(Light, src.getComponent(Light).type); l.apply(); }
  else if (src.getComponent(Camera)) { clone = scene.CreateGameObject('Camera', parent); clone.AddComponent(Camera); }
  else clone = scene.CreateGameObject('GameObject', parent);
  clone.transform.localPosition.copy(src.transform.localPosition);
  clone.transform.localRotation.copy(src.transform.localRotation);
  clone.transform.localScale.copy(src.transform.localScale);
  clone.transform.sync();
  const srcR = src.getComponent(MeshRenderer), dstR = clone.getComponent(MeshRenderer);
  if (srcR && dstR) { dstR.setColor(srcR.material.color.toHex()); dstR.material.metalness = srcR.material.metalness; dstR.material.roughness = srcR.material.roughness; dstR._refreshMaterial(); }
  for (const child of src.transform.children) cloneGameObject(child.gameObject, clone);
  return clone;
}

function saveScene() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scene.toJSON()));
    Window_EventBus.emit('console:log', { level: 'success', msg: `场景 "${scene.name}" 已保存到本地` });
    toast('✓ 场景已保存');
  } catch (e) {
    Window_EventBus.emit('console:log', { level: 'error', msg: '保存失败: ' + e.message });
  }
}
function loadScene() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) { toast('没有找到已保存的场景'); return; }
    scene.fromJSON(JSON.parse(raw));
    state.setSelected(null);
    toast('✓ 场景已加载');
  } catch (e) {
    Window_EventBus.emit('console:log', { level: 'error', msg: '加载失败: ' + e.message });
  }
}
function exportScene() {
  const data = JSON.stringify(scene.toJSON(), null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = scene.name + '.unityscene.json'; a.click();
  URL.revokeObjectURL(url);
  toast('✓ 场景已导出');
}
function buildGame() {
  try {
    const { filename, bytes } = downloadGame(scene);
    toast(`✓ 游戏已生成: ${filename} (${(bytes / 1024).toFixed(0)} KB)`);
    Window_EventBus.emit('console:log', {
      level: 'info',
      msg: `🚀 Built ${filename} — 双击即可运行，或放入 Capacitor 工程打包手机 App`,
    });
  } catch (e) {
    toast('✖ 构建失败: ' + e.message);
    Window_EventBus.emit('console:log', { level: 'error', msg: 'Build failed: ' + e.message });
  }
}
function buildGameMobile() {
  toast('提示：先 Build Game 导出 HTML，再运行 build-game.sh 生成手机工程');
  Window_EventBus.emit('console:log', {
    level: 'info',
    msg: '📱 手机打包：把导出的 game.html 放进 Capacitor 工程的 www/ 目录，执行 cap add android / ios',
  });
}
function importScene() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json';
  inp.addEventListener('change', () => {
    const f = inp.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { scene.fromJSON(JSON.parse(r.result)); state.setSelected(null); toast('✓ 场景已导入'); } catch (e) { toast('✖ 导入失败'); } };
    r.readAsText(f);
  });
  inp.click();
}

Window_EventBus.on('command', ({ cmd, go }) => {
  // create:* 系列（GameObject 菜单）
  if (cmd.startsWith('create:')) {
    const what = cmd.slice('create:'.length);
    if (what === 'empty') createEmpty();
    else if (what === 'Light') addLight();
    else if (what === 'Camera') addCamera();
    else createPrimitive(what);
    return;
  }
  // window:* 系列（面板切换）
  if (cmd.startsWith('window:')) {
    const panel = cmd.slice('window:'.length);
    if (panel === 'console' || panel === 'project') {
      document.querySelector(`.bottom-tab[data-tab="${panel}"]`)?.click();
    } else switchMobilePanel(panel);
    return;
  }
  switch (cmd) {
    case 'action:delete': deleteSelected(go); break;
    case 'action:deleteSelected': deleteSelected(); break;
    case 'action:duplicate': duplicateSelected(go); break;
    case 'action:rename': {
      if (!state.selected) break;
      const inp = document.querySelector('.inspector-name-input');
      if (inp) { inp.focus(); inp.select(); }
      if (window.innerWidth <= 820) switchMobilePanel('inspector');
      break;
    }
    case 'action:frame': sceneView.frameSelected(); break;
    case 'inspector:copy': inspector.copyComponents(); break;
    case 'inspector:paste': inspector.pasteComponents(); break;
    case 'inspector:reset': {
      if (state.selected) { state.selected.transform.localPosition.set(0, 0, 0); state.selected.transform.localRotation.set(0, 0, 0); state.selected.transform.localScale.set(1, 1, 1); toast('Transform 已重置'); }
      break;
    }
    case 'component:add': break;
    case 'scene:new': scene.clear(); state.setSelected(null); scene.name = 'Untitled'; toast('新建场景'); break;
    case 'scene:save': saveScene(); break;
    case 'scene:load': loadScene(); break;
    case 'scene:export': exportScene(); break;
    case 'scene:import': importScene(); break;
    case 'game:build': buildGame(); break;
    case 'game:buildMobile': buildGameMobile(); break;
    case 'scene:sample': scene.loadSampleScene(); state.setSelected(null); toast('示例场景已加载'); break;
    case 'help:about': showModal('About MiniUnity', 'MiniUnity v1.0.0 — 开源、轻量、跨平台的 Unity 风格 3D 引擎。<br>基于 Three.js + 自研组件系统，可打包为手机 App。<br><br>MIT License © 2026'); break;
    case 'help:shortcuts': showModal('快捷键', 'W / E / R — 移动 / 旋转 / 缩放 · Q — 选择<br>Ctrl+P — 播放/停止 · Ctrl+Shift+P — 暂停<br>Ctrl+S — 保存 · Ctrl+N — 新建场景<br>Ctrl+Z / Ctrl+Y — 撤销 / 重做<br>Ctrl+D — 复制物体 · Delete — 删除<br>Ctrl+Shift+C / Ctrl+Shift+V — 复制/粘贴组件<br>F — 聚焦选中物体<br>Ctrl+B — 构建游戏 (导出 game.html)'); break;
  }
  if (cmd.startsWith('component:')) addComponentToSelected(cmd.slice('component:'.length));
});
Window_EventBus.on('action:createFromPrefab', (key) => {
  if (key === 'light') addLight();
  else if (key === 'camera') addCamera();
  else createPrimitive(key.charAt(0).toUpperCase() + key.slice(1));
});

function addComponentToSelected(name) {
  const go = state.selected;
  if (!go) { toast('请先选择一个 GameObject'); return; }
  const DEF = { MeshFilter, MeshRenderer, Camera, Light, Rigidbody, Rotator };
  const def = DEF[name];
  if (!def) return;
  if (go.getComponent(def)) { toast('该组件已存在'); return; }
  const comp = def === Light ? go.AddComponent(Light, 'Directional') : go.AddComponent(def);
  comp?.apply?.();
  Window_EventBus.emit('console:log', { level: 'info', msg: `Added ${name} to ${go.name}` });
  toast('已添加组件: ' + name);
}

/* ============ 顶部按钮 ============ */
const btnPlay = document.getElementById('btn-play');
const btnPause = document.getElementById('btn-pause');
const btnStep = document.getElementById('btn-step');

btnPlay.addEventListener('click', () => Application.toggle());
btnPause.addEventListener('click', () => Application.pause());
btnStep.addEventListener('click', () => Application.step());
document.getElementById('btn-save').addEventListener('click', saveScene);
document.getElementById('btn-build').addEventListener('click', buildGame);
document.getElementById('btn-undo').addEventListener('click', () => history.undo());
document.getElementById('btn-redo').addEventListener('click', () => history.redo());
Window_EventBus.on('history:changed', ({ canUndo, canRedo }) => {
  document.getElementById('btn-undo').disabled = !canUndo;
  document.getElementById('btn-redo').disabled = !canRedo;
});

let _wasPlaying = false;
Window_EventBus.on('playmode:changed', ({ playing, paused }) => {
  // Play 状态隔离：进入前先冲掉待处理的撤销点并快照，退出后还原编辑态
  if (playing && !_wasPlaying) { history.commit(); history.enterPlay(); }
  if (!playing && _wasPlaying) history.exitPlay();
  _wasPlaying = playing;

  btnPlay.classList.toggle('active', playing && !paused);
  btnPlay.textContent = playing && !paused ? '■' : '▶';
  btnPause.classList.toggle('active', paused);
  const ind = document.getElementById('play-indicator');
  ind.classList.toggle('playing', playing);
  ind.textContent = playing ? (paused ? '● Paused' : '● Playing') : '● Edit Mode';
  const sm = document.getElementById('status-mode');
  sm.textContent = playing ? (paused ? 'Paused' : 'Play Mode') : 'Edit Mode';
  if (playing) switchView('game'); else switchView('scene');
});
Window_EventBus.on('stats:fps', fps => { document.getElementById('view-stats').textContent = `FPS ${fps}`; });
Window_EventBus.on('scene:changed', updateStatus);
Window_EventBus.on('hierarchy:changed', updateStatus);
Window_EventBus.on('scene:loaded', updateStatus);
function updateStatus() {
  document.getElementById('status-objects').textContent = 'Objects: ' + scene.count;
  document.getElementById('status-scene').textContent = 'Scene: ' + scene.name;
}

/* ============ 视图工具条 ============ */
document.querySelectorAll('#transform-tools .tool-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#transform-tools .tool-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    sceneView.setTool(btn.dataset.tool);
  });
});
document.getElementById('btn-grid').addEventListener('click', (e) => {
  e.currentTarget.classList.toggle('active');
  scene.setGridVisible(e.currentTarget.classList.contains('active'));
});
document.getElementById('btn-gizmo').addEventListener('click', (e) => {
  e.currentTarget.classList.toggle('active');
  scene.setAxesVisible(e.currentTarget.classList.contains('active'));
});

function switchView(mode) {
  state.viewMode = mode;
  sceneView.setViewMode(mode);
  document.querySelectorAll('.view-tab').forEach(t => t.classList.toggle('active', t.dataset.view === mode));
  document.querySelectorAll('.launch-group .tool-btn').forEach(t => t.classList.toggle('active', t.dataset.view === mode));
  document.getElementById('viewport-hint').style.display = mode === 'game' ? 'none' : '';
}
document.querySelectorAll('[data-view]').forEach(el => {
  if (el.classList.contains('view-tab') || el.classList.contains('tool-btn')) {
    el.addEventListener('click', () => switchView(el.dataset.view));
  }
});

/* ============ 快捷键 ============ */
document.addEventListener('keydown', (e) => {
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && e.key.toLowerCase() === 'p') { e.preventDefault(); e.shiftKey ? Application.pause() : Application.toggle(); return; }
  if (ctrl && e.key.toLowerCase() === 's') { e.preventDefault(); saveScene(); return; }
  if (ctrl && e.key.toLowerCase() === 'b') { e.preventDefault(); buildGame(); return; }
  if (ctrl && e.key.toLowerCase() === 'n') { e.preventDefault(); Window_EventBus.emit('command', { cmd: 'scene:new' }); return; }
  if (ctrl && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelected(); return; }
  if (ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? history.redo() : history.undo(); return; }
  if (ctrl && e.key.toLowerCase() === 'y') { e.preventDefault(); history.redo(); return; }
  if (ctrl && e.shiftKey && e.key.toLowerCase() === 'c') { e.preventDefault(); inspector.copyComponents(); return; }
  if (ctrl && e.shiftKey && e.key.toLowerCase() === 'v') { e.preventDefault(); inspector.pasteComponents(); return; }
  switch (e.key.toLowerCase()) {
    case 'q': setToolUI('none'); break;
    case 'w': setToolUI('translate'); break;
    case 'e': setToolUI('rotate'); break;
    case 'r': setToolUI('scale'); break;
    case 'f': sceneView.frameSelected(); break;
    case 'delete': case 'backspace': deleteSelected(); break;
  }
});
function setToolUI(tool) {
  document.querySelectorAll('#transform-tools .tool-btn').forEach(b => b.classList.toggle('active', b.dataset.tool === tool));
  sceneView.setTool(tool);
}

/* ============ 移动端面板切换 ============ */
const app = document.getElementById('app');
function switchMobilePanel(panel) {
  app.dataset.mobile = panel;
  document.querySelectorAll('.mobile-nav-btn').forEach(b => b.classList.toggle('active', b.dataset.panel === panel));
  if (panel === 'scene') setTimeout(() => Window_EventBus.emit('view:resized'), 50);
}
document.querySelectorAll('.mobile-nav-btn').forEach(btn => btn.addEventListener('click', () => switchMobilePanel(btn.dataset.panel)));
if (window.innerWidth <= 820) app.dataset.mobile = 'scene';
Window_EventBus.on('view:resized', () => window.dispatchEvent(new Event('resize')));
Window_EventBus.on('selection:changed', (go) => {
  if (go && window.innerWidth <= 820 && app.dataset.mobile === 'hierarchy') switchMobilePanel('inspector');
});

/* ============ 通用 UI 帮助函数 ============ */
let toastTimer = null;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.hidden = true, 2000);
}
function showModal(title, html) {
  let overlay = document.getElementById('modal-overlay');
  if (!overlay) {
    overlay = document.createElement('div'); overlay.id = 'modal-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:300;display:flex;align-items:center;justify-content:center;';
    document.body.appendChild(overlay);
  }
  overlay.innerHTML = `<div style="background:#2d2d2d;border:1px solid #444;border-radius:6px;max-width:420px;width:85%;box-shadow:0 10px 40px rgba(0,0,0,.6);">
    <div style="padding:12px 16px;border-bottom:1px solid #1a1a1a;color:#e0e0e0;font-weight:600">${title}</div>
    <div style="padding:18px 16px;line-height:1.7;color:#b8b8b8;font-size:12px">${html}</div>
    <div style="padding:10px 16px;text-align:right;border-top:1px solid #1a1a1a"><button id="modal-ok" style="background:#3a3a3a;border:1px solid #1a1a1a;border-radius:3px;padding:5px 18px;color:#e0e0e0">OK</button></div>
  </div>`;
  document.getElementById('modal-ok').onclick = () => overlay.remove();
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
}

/* ============ 启动完成 ============ */
updateStatus();
Window_EventBus.emit('console:log', { level: 'info', msg: '提示：File 菜单中可保存/导出场景' });
console.log('[MiniUnity] Engine started. Scene objects:', scene.count);

// 暴露调试接口
window.MiniUnity = { scene, state, sceneView, Application, Window_EventBus, history };
