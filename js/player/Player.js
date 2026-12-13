/**
 * Player.js — MiniUnity 独立游戏运行时
 * ---------------------------------------------------------------
 * 与编辑器完全解耦：加载导出的场景 JSON，用组件系统驱动游戏逻辑，
 * 提供触摸/鼠标相机操作、开场引擎动画与开发者署名。
 * 由 esbuild 打包进导出的 game.html，可双击 / 手机浏览器直接运行。
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Scene } from '../engine/Scene.js';

const DEVELOPER = 'Anonymous Zeng Gong';
const INTRO_DURATION = 3000; // 开场动画时长(ms)

class MiniUnityPlayer {
  constructor() {
    this._startTime = performance.now();
    this._introDone = false;
    this._orbitAngle = 0;
    this.clock = new THREE.Clock();

    this._injectStyles();
    this._buildUI();
    this._initScene();
    this._initRenderer();
    this._bindEvents();

    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  /* ---------------- UI ---------------- */
  _injectStyles() {
    const css = `
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
        background: #12141a; font-family: -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif;
        -webkit-user-select: none; user-select: none; touch-action: none; }
      #mu-root { position: fixed; inset: 0; }
      #mu-canvas-host { position: absolute; inset: 0; }
      #mu-canvas-host canvas { display: block; width: 100%; height: 100%; }

      /* ---------- HUD ---------- */
      #mu-hud { position: absolute; inset: 0; pointer-events: none; z-index: 5; }
      #mu-hud::before { content: ''; position: absolute; inset: 0;
        background: linear-gradient(to bottom, rgba(0,0,0,.35), transparent 18%, transparent 82%, rgba(0,0,0,.3));
        opacity: 0; transition: opacity .8s ease; }
      #mu-hud.visible::before { opacity: 1; }
      #mu-badge { position: absolute; top: 14px; left: 16px; display: flex; align-items: center; gap: 8px;
        color: #e8edf5; font-size: 12px; letter-spacing: .5px; text-shadow: 0 1px 4px rgba(0,0,0,.8);
        opacity: 0; transform: translateY(-8px); transition: opacity .8s ease, transform .8s ease; }
      #mu-hud.visible #mu-badge { opacity: .9; transform: none; }
      #mu-badge .mu-dot { width: 7px; height: 7px; border-radius: 50%;
        background: #4ade80; box-shadow: 0 0 10px #4ade80; }
      #mu-badge .mu-sep { opacity: .4; }
      #mu-credit { position: absolute; top: 14px; right: 16px; text-align: right;
        color: #e8edf5; font-size: 11px; line-height: 1.5; text-shadow: 0 1px 4px rgba(0,0,0,.8);
        opacity: 0; transition: opacity .8s ease; }
      #mu-hud.visible #mu-credit { opacity: .72; }
      #mu-credit .mu-dev { font-weight: 600; letter-spacing: .6px; }
      #mu-credit .mu-by { opacity: .6; font-size: 10px; }
      #mu-hint { position: absolute; bottom: 16px; left: 0; right: 0; text-align: center;
        color: #cfd8e6; font-size: 11px; letter-spacing: .5px; text-shadow: 0 1px 4px rgba(0,0,0,.8);
        opacity: 0; transition: opacity 1s ease; }
      #mu-hud.visible #mu-hint { opacity: .55; }
      #mu-fs { pointer-events: auto; position: absolute; bottom: 14px; right: 16px;
        width: 34px; height: 34px; border: 1px solid rgba(255,255,255,.25); border-radius: 6px;
        background: rgba(20,24,32,.4); color: #e8edf5; font-size: 15px; cursor: pointer;
        opacity: 0; transition: opacity .8s ease, background .2s; }
      #mu-hud.visible #mu-fs { opacity: .6; }
      #mu-fs:hover { background: rgba(60,70,90,.6); }

      /* ---------- 开场动画 ---------- */
      #mu-intro { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column;
        align-items: center; justify-content: center; background: #0e1016;
        transition: opacity .9s ease, transform .9s ease; }
      #mu-intro.out { opacity: 0; transform: scale(1.06); pointer-events: none; }
      #mu-intro::before { content: ''; position: absolute; inset: 0; opacity: .5;
        background: radial-gradient(circle at 50% 45%, rgba(70,110,190,.18), transparent 55%); }
      .mu-stage { position: relative; width: 150px; height: 150px; perspective: 600px; margin-bottom: 8px; }
      .mu-cube { position: absolute; inset: 25px; transform-style: preserve-3d;
        animation: mu-spin 3s cubic-bezier(.6,.05,.35,.95) infinite; }
      .mu-face { position: absolute; width: 100px; height: 100px; border: 1.5px solid rgba(120,170,255,.85);
        background: rgba(70,120,220,.07); box-shadow: inset 0 0 24px rgba(80,140,240,.15); }
      .mu-face.f1 { transform: translateZ(50px); }
      .mu-face.f2 { transform: rotateY(180deg) translateZ(50px); }
      .mu-face.f3 { transform: rotateY(90deg) translateZ(50px); }
      .mu-face.f4 { transform: rotateY(-90deg) translateZ(50px); }
      .mu-face.f5 { transform: rotateX(90deg) translateZ(50px); }
      .mu-face.f6 { transform: rotateX(-90deg) translateZ(50px); }
      @keyframes mu-spin { from { transform: rotateX(-20deg) rotateY(0); }
        to { transform: rotateX(-20deg) rotateY(360deg); } }
      .mu-title { position: relative; font-size: 30px; font-weight: 700; letter-spacing: 3px;
        color: #f2f6ff; text-shadow: 0 2px 20px rgba(80,140,240,.5); margin-top: 4px; }
      .mu-title span { color: #6ea8ff; }
      .mu-sub { position: relative; font-size: 11px; letter-spacing: 4px; color: #7f8ba3;
        margin-top: 8px; text-transform: uppercase; }
      .mu-bar { position: relative; width: 220px; height: 3px; border-radius: 3px;
        background: rgba(255,255,255,.08); margin-top: 26px; overflow: hidden; }
      .mu-bar i { display: block; height: 100%; width: 0%; background: linear-gradient(90deg,#3b7ddd,#7db1ff);
        box-shadow: 0 0 10px #5a94f0; transition: width .12s linear; }
      .mu-intro-credit { position: relative; margin-top: 18px; font-size: 11px; color: #6c7891; letter-spacing: 1px; }
      .mu-intro-credit b { color: #9fb4d8; font-weight: 600; }

      #mu-root { position: fixed; inset: 0; overflow: hidden; background: #12141a; }
      #mu-canvas-host, #mu-canvas-host canvas { width: 100%; height: 100%; display: block; }
      #mu-loading-error { position: absolute; inset: 0; display: none; align-items: center; justify-content: center;
        color: #ff8f8f; font-size: 14px; text-align: center; padding: 24px; z-index: 30; }
    `;
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
  }

  _buildUI() {
    const root = document.createElement('div');
    root.id = 'mu-root';
    root.innerHTML = `
      <div id="mu-canvas-host"></div>
      <div id="mu-hud">
        <div id="mu-badge"><span class="mu-dot"></span><span id="mu-scene-name">Game</span>
          <span class="mu-sep">|</span><span>MiniUnity Player</span></div>
        <div id="mu-credit"><div class="mu-dev">${DEVELOPER}</div><div class="mu-by">Developed by ${DEVELOPER}</div></div>
        <div id="mu-hint">拖拽旋转视角 · 滚轮 / 双指缩放 · 点击右上角全屏</div>
        <button id="mu-fs" title="全屏">⛶</button>
      </div>
      <div id="mu-intro">
        <div class="mu-stage"><div class="mu-cube">
          <div class="mu-face f1"></div><div class="mu-face f2"></div><div class="mu-face f3"></div>
          <div class="mu-face f4"></div><div class="mu-face f5"></div><div class="mu-face f6"></div>
        </div></div>
        <div class="mu-title">Mini<span>Unity</span></div>
        <div class="mu-sub">Lightweight 3D Engine</div>
        <div class="mu-bar"><i id="mu-progress"></i></div>
        <div class="mu-intro-credit">Developed by <b>${DEVELOPER}</b></div>
      </div>
      <div id="mu-loading-error"></div>
    `;
    document.body.appendChild(root);
    this.root = root;
    this.hud = root.querySelector('#mu-hud');
    this.intro = root.querySelector('#mu-intro');
    this.progress = root.querySelector('#mu-progress');
    this.canvasHost = root.querySelector('#mu-canvas-host');
    root.querySelector('#mu-fs').addEventListener('click', () => this._toggleFullscreen());
  }

  /* ---------------- 场景 ---------------- */
  _initScene() {
    this.scene = new Scene('Game');
    // 游戏运行时隐藏编辑器辅助物（网格 / 坐标轴），保留环境光
    this.scene.setGridVisible(false);
    this.scene.setAxesVisible(false);

    const data = window.__GAME_SCENE__;
    if (!data || data.format !== 'MiniUnityScene') {
      const err = this.root.querySelector('#mu-loading-error');
      err.style.display = 'flex';
      err.textContent = '场景数据缺失：请用编辑器的「导出游戏」功能生成 game.html';
      return;
    }
    this.scene.fromJSON(data);
    document.getElementById('mu-scene-name').textContent = data.name || 'Game';
  }

  _initRenderer() {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch (e) {
      const err = this.root.querySelector('#mu-loading-error');
      err.style.display = 'flex';
      err.textContent = '无法创建 WebGL 上下文，请在支持 WebGL 的浏览器中打开';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.canvasHost.appendChild(renderer.domElement);
    this.renderer = renderer;

    // 优先使用场景内的 Camera 组件，否则用默认游戏相机
    let gameCam = null;
    this.scene.forEach(go => {
      const cam = go.getComponent('Camera');
      if (cam && cam._cam && !gameCam) gameCam = cam._cam;
    });
    this._camFromScene = !!gameCam;
    this.camera = gameCam || new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 2000);
    if (!gameCam) this.camera.position.set(7, 5.5, 9);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();

    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.target.set(0, 0.8, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 2;
    this.controls.maxDistance = 40;
    this.controls.enabled = false; // 开场动画期间锁定，结束后开启
    this.controls.update();
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      if (!this.renderer) return;
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    });
    document.addEventListener('fullscreenchange', () => {
      this.root.querySelector('#mu-fs').textContent = document.fullscreenElement ? '⛶' : '⛶';
    });
  }

  _toggleFullscreen() {
    if (!document.fullscreenElement) this.root.requestFullscreen?.();
    else document.exitFullscreen?.();
  }

  /* ---------------- 开场动画 ---------------- */
  _updateIntro(elapsed) {
    if (this._introDone) return;
    const p = Math.min(elapsed / INTRO_DURATION, 1);
    // 进度条：前 75% 时间加载到 95%，最后快速补满
    const bar = p < 0.75 ? (p / 0.75) * 0.95 : 0.95 + ((p - 0.75) / 0.25) * 0.05;
    this.progress.style.width = (bar * 100).toFixed(1) + '%';
    // 开场相机缓慢环绕，营造引擎演示感
    if (this.camera && !this._camFromScene) {
      this._orbitAngle += 0.0035;
      const r = 11;
      this.camera.position.set(Math.sin(this._orbitAngle) * r, 5.5, Math.cos(this._orbitAngle) * r);
      this.camera.lookAt(0, 0.8, 0);
    }
    if (p >= 1) {
      this._introDone = true;
      this.intro.classList.add('out');
      this.hud.classList.add('visible');
      if (this.controls) {
        this.controls.enabled = true;
        if (this._camFromScene) this.controls.update();
      }
      setTimeout(() => { this.intro.style.display = 'none'; }, 950);
    }
  }

  /* ---------------- 主循环 ---------------- */
  animate() {
    requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = performance.now() - this._startTime;

    this._updateIntro(elapsed);
    if (this._introDone) {
      // 驱动所有组件的 update —— 这正是 Unity MonoBehaviour 的核心概念
      this.scene.forEach(go => {
        if (!go.activeInHierarchy) return;
        for (const c of go.components) {
          if (typeof c.update === 'function' && c.enabled !== false) c.update(dt);
        }
      });
      if (this.controls) this.controls.update();
    }
    if (this.renderer && this.camera) this.renderer.render(this.scene.threeScene, this.camera);
  }
}

// 内联场景由导出时注入 window.__GAME_SCENE__；此处启动（防止重复实例化）
function _bootPlayer() {
  if (!window.__muPlayer) window.__muPlayer = new MiniUnityPlayer();
}
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', _bootPlayer);
else _bootPlayer();
