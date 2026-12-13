/**
 * SceneView.js — 场景视图
 * 负责 Three.js 渲染、相机轨道控制、射线拾取、Transform Gizmo 与运行循环。
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { Application } from '../engine/Application.js';
import { Window_EventBus, MeshRenderer } from '../engine/Engine.js';

export class SceneView {
  constructor(container, scene, state) {
    this.container = container;
    this.scene = scene;
    this.state = state; // { selected, setSelected, tool, viewMode }
    this.three = scene.threeScene;

    if (this._initRenderer() === false) {
      this.clock = new THREE.Clock();
      this.viewMode = 'scene';
      return; // WebGL 不可用，跳过 3D 初始化
    }
    this._initCamera();
    this._initControls();
    this._initGizmo();
    this._initPicking();
    this._initSelectionOutline();
    this._bindEvents();

    this.clock = new THREE.Clock();
    this._fpsAcc = 0; this._fpsFrames = 0; this._fpsTimer = 0;
    this.viewMode = 'scene';
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  _initRenderer() {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (err) {
      // WebGL 不可用时优雅降级：显示提示而非让整个编辑器崩溃
      this.container.innerHTML = `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#888;text-align:center;padding:24px;gap:10px">
        <div style="font-size:44px;opacity:.4">⬡</div>
        <div style="color:#ccc;font-size:13px">无法创建 WebGL 上下文</div>
        <div style="font-size:11px;max-width:320px;line-height:1.6">当前浏览器/环境未启用 WebGL。编辑器面板仍可使用。<br>请在支持 WebGL 的浏览器中打开，或开启硬件加速。</div>
      </div>`;
      this.renderer = null;
      return false;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(renderer.domElement);
    this.renderer = renderer;
    this._resize();
  }

  _initCamera() {
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 2000);
    this.camera.position.set(6.5, 4.5, 7.5);
  }

  _initControls() {
    const controls = new OrbitControls(this.camera, this.renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.screenSpacePanning = true;
    controls.minDistance = 1.5;
    controls.maxDistance = 120;
    controls.target.set(0, 0.6, -0.6);
    controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    controls.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
    controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
    // 触摸：单指旋转，双指缩放/平移
    controls.touches.ONE = THREE.TOUCH.ROTATE;
    controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    controls.update();
    this.controls = controls;
  }

  _initGizmo() {
    const gizmo = new TransformControls(this.camera, this.renderer.domElement);
    gizmo.setSize(0.85);
    gizmo.addEventListener('dragging-changed', (e) => { this.controls.enabled = !e.value; });
    gizmo.addEventListener('objectChange', () => {
      const go = this.state.selected;
      if (!go) return;
      go.transform.syncFromNode();
      Window_EventBus.emit('transform:changed', go);
    });
    // TransformControls 的辅助对象需加入场景
    this.three.add(gizmo.getHelper());
    this.gizmo = gizmo;
    this.setTool(this.state.tool || 'translate');
  }

  _initPicking() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this._downPos = null;
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', (e) => { this._downPos = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', (e) => {
      if (!this._downPos) return;
      const dist = Math.hypot(e.clientX - this._downPos.x, e.clientY - this._downPos.y);
      this._downPos = null;
      if (dist > 5) return; // 拖拽，不算点击
      if (e.button !== 0) return;
      if (this.gizmo.dragging) return;
      this._pick(e);
    });
  }

  _pick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.three.children, true);
    const hit = hits.find(h => {
      let o = h.object;
      while (o) { if (o.userData?.engineObject) return true; o = o.parent; }
      return false;
    });
    if (!hit) { this.state.setSelected(null); return; }
    let o = hit.object;
    while (o && !o.userData?.engineObject) o = o.parent;
    if (o?.userData?.engineObject) this.state.setSelected(o.userData.engineObject);
  }

  _initSelectionOutline() {
    // 选中物体高亮：使用包围盒辅助线
    this.boxHelper = new THREE.BoxHelper(new THREE.Object3D(), 0x4a9eff);
    this.boxHelper.material.depthTest = false;
    this.boxHelper.material.transparent = true;
    this.boxHelper.material.opacity = 0.9;
    this.boxHelper.renderOrder = 999;
    this.boxHelper.visible = false;
    this.three.add(this.boxHelper);
  }

  _refreshOutline() {
    const go = this.state.selected;
    if (go && go.activeInHierarchy) {
      this.boxHelper.setFromObject(go.transform._node);
      // BoxHelper 对空节点无效；尝试找到第一个 Mesh
      const mesh = this._findMesh(go.transform._node);
      if (mesh) { this.boxHelper.setFromObject(mesh); this.boxHelper.visible = true; }
      else this.boxHelper.visible = false;
      this.gizmo.attach(go.transform._node);
    } else {
      this.boxHelper.visible = false;
      this.gizmo.detach();
    }
  }

  _findMesh(node) {
    let found = null;
    node.traverse(o => { if (!found && o.isMesh) found = o; });
    return found;
  }

  _bindEvents() {
    Window_EventBus.on('transform:changed', () => this._refreshOutline());
    Window_EventBus.on('gameobject:changed', () => this._refreshOutline());
    Window_EventBus.on('scene:changed', () => this._refreshOutline());
    Window_EventBus.on('scene:loaded', () => this._refreshOutline());
    Window_EventBus.on('selection:changed', () => this._refreshOutline());
    Window_EventBus.on('playmode:changed', ({ playing }) => {
      this.gizmo.enabled = !playing;
      this.boxHelper.visible = !playing && this.boxHelper.visible;
      if (!playing) this._refreshOutline();
    });
    const ro = new ResizeObserver(() => this._resize());
    ro.observe(this.container);
    window.addEventListener('resize', () => this._resize());
  }

  setTool(tool) {
    this.state.tool = tool;
    if (!this.gizmo) return;
    if (tool === 'none') { this.gizmo.detach(); return; }
    const modes = { translate: 'translate', rotate: 'rotate', scale: 'scale' };
    this.gizmo.setMode(modes[tool] || 'translate');
    if (this.state.selected) this.gizmo.attach(this.state.selected.transform._node);
  }

  setViewMode(mode) {
    this.viewMode = mode;
    if (mode === 'game') {
      this.gridVisibleSaved = this.scene.grid.visible;
      this.scene.setGridVisible(false);
      this.scene.setAxesVisible(false);
      this.boxHelper.visible = false;
      this.gizmo.detach();
    } else {
      this.scene.setGridVisible(this.gridVisibleSaved !== false);
      this._refreshOutline();
    }
  }

  _resize() {
    if (!this.renderer) return;
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    if (!w || !h) return;
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    this.renderer.setSize(w, h, false);
  }

  /** 重置编辑器相机视角 */
  frameSelected() {
    const go = this.state.selected;
    if (!go) { this.camera.position.set(7, 6, 9); this.controls.target.set(0, 0.5, 0); this.controls.update(); return; }
    const box = new THREE.Box3().setFromObject(go.transform._node);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length() || 1;
    this.controls.target.copy(center);
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    this.camera.position.copy(center).add(dir.multiplyScalar(size * 1.6));
    this.controls.update();
  }

  animate() {
    requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);

    // FPS 统计
    this._fpsAcc += dt; this._fpsFrames++; this._fpsTimer += dt;
    if (this._fpsTimer >= 0.5) {
      const fps = Math.round(this._fpsFrames / this._fpsAcc);
      Window_EventBus.emit('stats:fps', fps);
      this._fpsAcc = 0; this._fpsFrames = 0; this._fpsTimer = 0;
    }

    if (Application.isPlaying && !Application.isPaused) {
      Application.time += dt;
      Application.deltaTime = dt;
      // 调用所有组件 update（MonoBehaviour 概念）
      this.scene.forEach(go => {
        if (!go.activeInHierarchy) return;
        for (const c of go.components) if (typeof c.update === 'function' && c.enabled) c.update(dt);
      });
      this._refreshOutline();
    }

    this.controls.update();
    this.renderer.render(this.three, this.camera);
  }
}
