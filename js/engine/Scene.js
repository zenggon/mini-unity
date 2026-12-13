/**
 * Scene.js — 场景管理与序列化
 * Scene 是容纳根 GameObject 的容器；负责把引擎对象树挂接到 Three.js 场景。
 */
import * as THREE from 'three';
import { GameObject, Transform, MeshFilter, MeshRenderer, Camera, Light, Rigidbody, Rotator, Window_EventBus, COMPONENTS, getComponentTypeName } from './Engine.js';
import { Vector3, Vector3Euler, Color } from './Math.js';

export class Scene {
  constructor(name = 'SampleScene') {
    this.name = name;
    this.rootObjects = [];
    this.threeScene = new THREE.Scene();
    this.threeScene.background = new THREE.Color(0x1a1d24);
    this._setupEnvironment();
  }

  _setupEnvironment() {
    // 网格地面（编辑器辅助，不属于场景对象树）
    const grid = new THREE.GridHelper(60, 60, 0x444a55, 0x2e323a);
    grid.material.opacity = 0.55;
    grid.material.transparent = true;
    grid.name = '__editor_grid';
    this.grid = grid;
    this.threeScene.add(grid);

    const axes = new THREE.AxesHelper(3);
    axes.name = '__editor_axes';
    axes.visible = false;
    this.axes = axes;
    this.threeScene.add(axes);

    this.threeScene.add(new THREE.HemisphereLight(0xbfd4ee, 0x4a4438, 0.85));
  }

  /** 创建一个 GameObject 并挂载到场景（或指定父对象） */
  CreateGameObject(name = 'GameObject', parent = null) {
    const go = new GameObject(name);
    this.Add(go, parent);
    return go;
  }

  /** 创建带基本网格的 3D 物体 */
  CreatePrimitive(type, parent = null) {
    const go = this.CreateGameObject(type, parent);
    go.AddComponent(MeshFilter, type);
    go.AddComponent(MeshRenderer);
    go.transform.sync();
    return go;
  }

  Add(go, parent = null) {
    if (parent) go.transform.setParent(parent.transform);
    else {
      this.rootObjects.push(go);
      if (go.transform._node.parent !== this.threeScene) this.threeScene.add(go.transform._node);
    }
    this._syncVisibility(go);
    Window_EventBus.emit('hierarchy:changed');
    Window_EventBus.emit('scene:changed');
  }

  Remove(go) {
    const idx = this.rootObjects.indexOf(go);
    if (idx >= 0) this.rootObjects.splice(idx, 1);
    else if (go.transform.parent) {
      const sibs = go.transform.parent.children;
      const i = sibs.indexOf(go.transform);
      if (i >= 0) sibs.splice(i, 1);
    }
    this._removeNodeRecursively(go);
    Window_EventBus.emit('hierarchy:changed');
    Window_EventBus.emit('scene:changed');
  }

  _removeNodeRecursively(go) {
    // 先递归释放子对象的 GPU 资源，再移除节点
    for (const c of go.transform.children) this._removeNodeRecursively(c.gameObject);
    // 释放几何体与材质（Three.js 不会自动回收）
    const filter = go.getComponent('MeshFilter');
    if (filter && filter._geometry) filter._geometry.dispose();
    const renderer = go.getComponent('MeshRenderer');
    if (renderer && renderer._mesh && renderer._mesh.material) renderer._mesh.material.dispose();
    const cam = go.getComponent('Camera');
    if (cam && cam._cam) cam._cam.clear?.();
    const light = go.getComponent('Light');
    if (light && light._light) {
      const node = go.transform._node;
      try { if (light._light.target && light._light.target.parent === node) node.remove(light._light.target); } catch (e) {}
      if (light._light.dispose) light._light.dispose();
    }
    const node = go.transform._node;
    if (node.parent) node.parent.remove(node);
    go.destroy();
  }

  _syncVisibility(go) {
    go.transform._node.visible = go.activeSelf;
    for (const child of go.transform.children) this._syncVisibility(child.gameObject);
  }

  /** 遍历所有 GameObject */
  forEach(fn) {
    const walk = (go) => { fn(go); for (const c of go.transform.children) walk(c.gameObject); };
    [...this.rootObjects].forEach(walk);
  }
  get count() { let n = 0; this.forEach(() => n++); return n; }
  findByID(id) {
    let found = null;
    this.forEach(go => { if (go.instanceID === id) found = go; });
    return found;
  }

  setGridVisible(v) { this.grid.visible = !!v; }
  setAxesVisible(v) { this.axes.visible = !!v; }

  clear() {
    [...this.rootObjects].forEach(go => this._removeNodeRecursively(go));
    this.rootObjects = [];
    Window_EventBus.emit('hierarchy:changed');
    Window_EventBus.emit('scene:changed');
  }

  /* ------- 序列化 / 反序列化 ------- */
  toJSON() {
    const serializeGO = (go) => ({
      name: go.name,
      active: go.activeSelf,
      transform: {
        position: go.transform.localPosition.toArray(),
        rotation: go.transform.localRotation.toArray(),
        scale: go.transform.localScale.toArray(),
      },
      components: go.components.filter(c => !(c instanceof Transform)).map(c => this._serializeComponent(c)),
      children: go.transform.children.map(c => serializeGO(c.gameObject)),
    });
    return {
      format: 'MiniUnityScene',
      version: 1,
      name: this.name,
      roots: this.rootObjects.map(serializeGO),
    };
  }

  _serializeComponent(c) {
    const base = { type: getComponentTypeName(c) };
    if (c instanceof MeshFilter) base.primitiveType = c.primitiveType;
    if (c instanceof MeshRenderer) {
      base.color = c.material.color.toHex();
      base.metalness = c.material.metalness;
      base.roughness = c.material.roughness;
      base.wireframe = c.material.wireframe;
    }
    if (c instanceof Camera) {
      base.fieldOfView = c.fieldOfView; base.nearClipPlane = c.nearClipPlane; base.farClipPlane = c.farClipPlane;
    }
    if (c instanceof Light) {
      base.lightType = c.type; base.color = c.color.toHex(); base.intensity = c.intensity; base.range = c.range;
      base.spotAngle = c.spotAngle; base.castShadows = c.castShadows;
    }
    if (c instanceof Rigidbody) { base.mass = c.mass; base.useGravity = c.useGravity; base.isKinematic = c.isKinematic; }
    if (c instanceof Rotator) base.speed = c.speed.toArray();
    return base;
  }

  fromJSON(data) {
    this.clear();
    if (!data || data.format !== 'MiniUnityScene') return false;
    this.name = data.name || 'Scene';
    const build = (d, parent) => {
      let go;
      const hasMesh = d.components?.some(c => c.type === 'MeshFilter');
      if (hasMesh) {
        const mf = d.components.find(c => c.type === 'MeshFilter');
        go = this.CreatePrimitive(mf.primitiveType || 'Cube', parent);
      } else go = this.CreateGameObject(d.name, parent);
      go.name = d.name;
      go.activeSelf = d.active !== false;
      const t = d.transform || {};
      go.transform.localPosition.copy(Vector3.fromArray(t.position));
      go.transform.localRotation.copy(Vector3Euler.fromArray(t.rotation));
      go.transform.localScale.copy(Vector3.fromArray(t.scale));
      go.transform.sync();

      for (const cd of (d.components || [])) {
        // CreatePrimitive 已自带 MeshFilter / MeshRenderer，不能重复添加
        if (cd.type === 'MeshFilter' || cd.type === 'Transform') continue;
        const def = COMPONENTS[cd.type];
        if (!def) continue;
        let comp;
        if (cd.type === 'MeshRenderer') {
          comp = go.getComponent(MeshRenderer) || go.AddComponent(MeshRenderer); // 复用已存在的，避免组件累积
        } else if (def === Light) comp = go.AddComponent(Light, cd.lightType || 'Directional');
        else comp = go.AddComponent(def);
        if (comp instanceof MeshRenderer) {
          if (cd.color) comp.setColor(cd.color);
          comp.material.metalness = cd.metalness ?? 0.1;
          comp.material.roughness = cd.roughness ?? 0.65;
          comp.material.wireframe = !!cd.wireframe;
          comp._refreshMaterial();
        }
        if (comp instanceof Camera) {
          comp.fieldOfView = cd.fieldOfView ?? 60;
          comp.nearClipPlane = cd.nearClipPlane ?? 0.1;
          comp.farClipPlane = cd.farClipPlane ?? 1000;
          comp.apply();
        }
        if (comp instanceof Light) {
          comp.color = Color.fromHex(cd.color || '#fff5d6');
          comp.intensity = cd.intensity ?? 1.2;
          comp.range = cd.range ?? 10;
          comp.spotAngle = cd.spotAngle ?? 45;
          comp.castShadows = cd.castShadows !== false;
          comp.apply();
        }
        if (comp instanceof Rigidbody) { comp.mass = cd.mass ?? 1; comp.useGravity = cd.useGravity !== false; comp.isKinematic = !!cd.isKinematic; }
        if (comp instanceof Rotator) comp.speed.copy(Vector3.fromArray(cd.speed));
      }
      for (const child of (d.children || [])) build(child, go);
      return go;
    };
    (data.roots || []).forEach(d => build(d, null));
    Window_EventBus.emit('scene:loaded');
    return true;
  }

  /** 生成一个演示场景 */
  loadSampleScene() {
    this.clear();
    this.name = 'SampleScene';

    const floor = this.CreatePrimitive('Plane', null);
    floor.name = 'Ground';
    floor.transform.localScale.set(8, 8, 8);
    const floorR = floor.getComponent(MeshRenderer);
    floorR.setColor('#4a5560'); floorR.material.roughness = 0.9; floorR._refreshMaterial();

    const cube = this.CreatePrimitive('Cube', null);
    cube.name = 'Cube';
    cube.transform.localPosition.set(0, 0.5, 0);
    cube.AddComponent(Rotator);

    const sphere = this.CreatePrimitive('Sphere', null);
    sphere.name = 'Sphere';
    sphere.transform.localPosition.set(-2, 0.5, 0.4);
    sphere.getComponent(MeshRenderer).setColor('#e07a5f');

    const cylinder = this.CreatePrimitive('Cylinder', null);
    cylinder.name = 'Cylinder';
    cylinder.transform.localPosition.set(2, 0.5, 0.4);
    cylinder.transform.localScale.set(0.8, 1.4, 0.8);
    cylinder.getComponent(MeshRenderer).setColor('#81b29a');

    // 一个带子物体的组合，演示父子层级
    const parent = this.CreateGameObject('Group', null);
    parent.transform.localPosition.set(0, 0, -2.5);
    const torus = this.CreatePrimitive('Torus', parent);
    torus.name = 'Torus';
    torus.transform.localPosition.set(-0.9, 0.9, 0);
    torus.getComponent(MeshRenderer).setColor('#f2cc8f');

    const capsule = this.CreatePrimitive('Capsule', parent);
    capsule.name = 'Capsule';
    capsule.transform.localPosition.set(0.9, 0.9, 0);
    capsule.getComponent(MeshRenderer).setColor('#9d8189');

    const light = this.CreateGameObject('Directional Light', null);
    const l = light.AddComponent(Light, 'Directional');
    l.intensity = 1.6; l.color = Color.fromHex('#fff2d6'); l.apply();
    light.transform.localRotation.set(0, 0, 0);
    light.transform.sync();

    Window_EventBus.emit('scene:loaded');
    return this;
  }
}
