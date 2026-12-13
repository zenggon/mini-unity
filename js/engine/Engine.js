/**
 * Engine.js — 引擎核心对象模型
 * 借鉴 Unity 的组件式架构：Object → Component → GameObject / 各功能组件。
 * 所有类均为自研实现，Three.js 仅作为底层渲染后端。
 */
import * as THREE from 'three';
import { Vector3, Vector3Euler, Color, Mathf } from './Math.js';

let __nextId = 1;

/** UnityEngine.Object 的轻量对应：所有引擎对象的基类 */
export class Object {
  constructor(name = 'Object') {
    this._id = __nextId++;
    this.name = name;
    this.enabled = true;
    this.hideFlags = 0;
  }
  get instanceID() { return this._id; }
  destroy() { this.onDestroy?.(); }
}

/** 组件基类：必须依附于 GameObject */
export class Component extends Object {
  constructor(gameObject) {
    super();
    this.gameObject = gameObject;
    this.transform = gameObject ? gameObject.transform : null;
  }
}

/** Transform：描述位置、旋转、缩放与父子层级（Unity 核心组件） */
export class Transform extends Component {
  constructor(gameObject) {
    super(gameObject);
    this.localPosition = new Vector3(0, 0, 0);
    this.localRotation = new Vector3Euler(0, 0, 0);
    this.localScale = new Vector3(1, 1, 1);
    this.parent = null;
    this.children = [];
    this._node = new THREE.Object3D();
    this._node.userData.engineObject = gameObject;
    // 向量任一分量变化时自动同步到 Three.js 节点，避免手动遗漏 sync()
    const dirty = () => this.sync();
    this.localPosition.setOnChange(dirty);
    this.localRotation.setOnChange(dirty);
    this.localScale.setOnChange(dirty);
  }

  get position() { return this.localPosition; }
  set position(v) { this.localPosition.copy(v); this.sync(); }
  get rotation() { return this.localRotation; }
  set rotation(v) { this.localRotation.copy(v); this.sync(); }
  get eulerAngles() { return this.localRotation; }
  get localEulerAngles() { return this.localRotation; }
  get scale() { return this.localScale; }
  set scale(v) { this.localScale.copy(v); this.sync(); }

  /** 把逻辑坐标同步到 Three.js 节点 */
  sync() {
    const n = this._node;
    n.position.set(this.localPosition.x, this.localPosition.y, this.localPosition.z);
    n.rotation.set(
      this.localRotation.x * Mathf.D2R,
      this.localRotation.y * Mathf.D2R,
      this.localRotation.z * Mathf.D2R
    );
    n.scale.set(this.localScale.x, this.localScale.y, this.localScale.z);
  }

  /** 从 Three.js 节点反读（用于 Gizmo 拖拽后回写） */
  syncFromNode() {
    const n = this._node;
    this.localPosition.set(n.position.x, n.position.y, n.position.z);
    this.localRotation.set(n.rotation.x * Mathf.R2D, n.rotation.y * Mathf.R2D, n.rotation.z * Mathf.R2D);
    this.localScale.set(n.scale.x, n.scale.y, n.scale.z);
  }

  setParent(parent, worldPositionStays = false) {
    if (this.parent) {
      const i = this.parent.children.indexOf(this);
      if (i >= 0) this.parent.children.splice(i, 1);
    }
    this.parent = parent;
    if (parent) {
      parent.children.push(this);
      parent._node.add(this._node);
    } else if (this._node.parent) {
      this._node.parent.remove(this._node);
    }
    if (!worldPositionStays) this.sync();
  }

  lookAt(target) {
    const p = this._node.parent;
    const targetV = target instanceof Vector3 ? new THREE.Vector3(target.x, target.y, target.z) : target;
    this._node.lookAt(targetV);
    this.syncFromNode();
  }
}

/** GameObject：场景中的实体，组件的容器 */
export class GameObject extends Object {
  constructor(name = 'GameObject') {
    super(name);
    this.components = [];
    this.activeSelf = true;
    this.isStatic = false;
    this.transform = this.AddComponent(Transform);
    this.transform.sync();
  }

  get activeInHierarchy() {
    let t = this.transform;
    while (t) {
      if (!t.gameObject.activeSelf) return false;
      t = t.parent;
    }
    return true;
  }

  AddComponent(TypeOrName, ...args) {
    const def = resolveComponent(TypeOrName);
    if (!def) return null;
    // Transform 唯一
    if (def === Transform && this.getComponent(Transform)) return this.getComponent(Transform);
    const comp = new def(this, ...args);
    comp.name = def.displayName || def.name;
    this.components.push(comp);
    comp.onAdd?.(this);
    Window_EventBus.emit('component:added', { go: this, component: comp });
    return comp;
  }

  getComponent(TypeOrName) {
    const def = resolveComponent(TypeOrName);
    if (!def) return null;
    return this.components.find(c => c instanceof def) || null;
  }
  getComponents(TypeOrName) {
    const def = resolveComponent(TypeOrName);
    if (!def) return [];
    return this.components.filter(c => c instanceof def);
  }
  RemoveComponent(comp) {
    if (comp === this.transform) return false;
    const i = this.components.indexOf(comp);
    if (i < 0) return false;
    this.components.splice(i, 1);
    comp.onRemove?.();
    Window_EventBus.emit('component:removed', { go: this, component: comp });
    return true;
  }
  setActive(value) {
    this.activeSelf = !!value;
    this.transform._node.visible = this.activeSelf;
    Window_EventBus.emit('gameobject:changed', this);
  }
}

/* ============ 内置功能组件 ============ */

const PRIMITIVES = ['Cube', 'Sphere', 'Cylinder', 'Plane', 'Capsule', 'Torus', 'Cone'];

/** MeshFilter：持有几何体类型 */
export class MeshFilter extends Component {
  constructor(go, primitiveType = 'Cube') {
    super(go);
    this.name = 'Mesh Filter';
    this.primitiveType = PRIMITIVES.includes(primitiveType) ? primitiveType : 'Cube';
    this._geometry = null;
  }
  get mesh() { return this._geometry; }
  rebuild() {
    this._geometry = buildGeometry(this.primitiveType);
    const renderer = this.gameObject.getComponent(MeshRenderer);
    if (renderer) renderer._applyMesh();
    Window_EventBus.emit('gameobject:changed', this.gameObject);
  }
  onAdd() { this.rebuild(); }
}

/** MeshRenderer：负责可见网格与材质 */
export class MeshRenderer extends Component {
  constructor(go) {
    super(go);
    this.name = 'Mesh Renderer';
    this.material = { color: new Color(0.55, 0.68, 0.85), metalness: 0.1, roughness: 0.65, wireframe: false };
    this.castShadows = true;
    this.receiveShadows = true;
    this._mesh = null;
  }
  onAdd() { this._applyMesh(); }
  _applyMesh() {
    const filter = this.gameObject.getComponent(MeshFilter);
    if (!filter) return;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.material.color.toHex()),
      metalness: this.material.metalness,
      roughness: this.material.roughness,
      wireframe: this.material.wireframe,
    });
    if (this._mesh) {
      this._mesh.geometry = filter._geometry;
      this._mesh.material.dispose();
      this._mesh.material = mat;
    } else {
      this._mesh = new THREE.Mesh(filter._geometry, mat);
      this._mesh.castShadow = this.castShadows;
      this._mesh.receiveShadow = this.receiveShadows;
      this._mesh.userData.engineObject = this.gameObject;
      this.gameObject.transform._node.add(this._mesh);
    }
  }
  setColor(hex) { this.material.color = Color.fromHex(hex); this._refreshMaterial(); }
  _refreshMaterial() {
    if (!this._mesh) return;
    this._mesh.material.color.set(this.material.color.toHex());
    this._mesh.material.metalness = this.material.metalness;
    this._mesh.material.roughness = this.material.roughness;
    this._mesh.material.wireframe = this.material.wireframe;
    this._mesh.material.needsUpdate = true;
    Window_EventBus.emit('gameobject:changed', this.gameObject);
  }
}

export class Camera extends Component {
  constructor(go) {
    super(go);
    this.name = 'Camera';
    this.fieldOfView = 60;
    this.nearClipPlane = 0.1;
    this.farClipPlane = 1000;
    this.clearFlags = 'Skybox';
    this._cam = null;
  }
  onAdd() {
    this._cam = new THREE.PerspectiveCamera(this.fieldOfView, 1, this.nearClipPlane, this.farClipPlane);
    this._cam.userData.engineObject = this.gameObject;
    this.gameObject.transform._node.add(this._cam);
  }
  apply() {
    if (!this._cam) return;
    this._cam.fov = this.fieldOfView;
    this._cam.near = this.nearClipPlane;
    this._cam.far = this.farClipPlane;
    this._cam.updateProjectionMatrix();
  }
}

export class Light extends Component {
  constructor(go, lightType = 'Directional') {
    super(go);
    this.name = 'Light';
    this.type = ['Directional', 'Point', 'Spot'].includes(lightType) ? lightType : 'Directional';
    this.color = new Color(1, 0.95, 0.85);
    this.intensity = 1.2;
    this.range = 10;
    this.spotAngle = 45;
    this.castShadows = true;
    this._light = null;
  }
  onAdd() { this._rebuild(); }
  _rebuild() {
    const node = this.gameObject.transform._node;
    if (this._light) {
      node.remove(this._light);
      // 方向光/聚光灯的 target 也挂在节点上，必须一并移除，否则反复 apply 会累积
      try { if (this._light.target && this._light.target.parent === node) node.remove(this._light.target); } catch (e) {}
      if (this._light.dispose) this._light.dispose();
    }
    let l;
    const col = new THREE.Color(this.color.toHex());
    if (this.type === 'Directional') {
      l = new THREE.DirectionalLight(col, this.intensity);
      // 方向光方向 = position - target.position，二者不能重合，否则光照失效
      l.position.set(0, 4, 2);
      l.target.position.set(0, 0, 0);
      node.add(l.target);
      l.castShadow = this.castShadows;
      if (l.shadow) {
        l.shadow.mapSize.set(1024, 1024);
        l.shadow.camera.near = 0.5; l.shadow.camera.far = 40;
        l.shadow.camera.left = -12; l.shadow.camera.right = 12;
        l.shadow.camera.top = 12; l.shadow.camera.bottom = -12;
        l.shadow.bias = -0.0005;
      }
    } else if (this.type === 'Point') {
      l = new THREE.PointLight(col, this.intensity, this.range);
      l.position.set(0, 0, 0);
    } else {
      l = new THREE.SpotLight(col, this.intensity, this.range, this.spotAngle * Mathf.D2R);
      l.position.set(0, 0, 0);
      l.target.position.set(0, 0, -1);
      node.add(l.target);
      l.castShadow = this.castShadows;
    }
    l.userData.engineObject = this.gameObject;
    node.add(l);
    this._light = l;
    Window_EventBus.emit('scene:lightsChanged');
  }
  apply() { this._rebuild(); }
}

/** Rigidbody 风格占位组件（为扩展预留，带质量与 Use Gravity） */
export class Rigidbody extends Component {
  constructor(go) {
    super(go);
    this.name = 'Rigidbody';
    this.mass = 1;
    this.useGravity = true;
    this.isKinematic = false;
    this.velocity = new Vector3(0, 0, 0);
  }
}

/** 示例脚本组件：让物体持续旋转（演示 MonoBehaviour 概念） */
export class Rotator extends Component {
  constructor(go) {
    super(go);
    this.name = 'Rotator (Script)';
    this.speed = new Vector3(0, 45, 0);
  }
  update(dt) {
    if (!this.enabled) return;
    const t = this.gameObject.transform;
    t.localRotation.x += this.speed.x * dt;
    t.localRotation.y += this.speed.y * dt;
    t.localRotation.z += this.speed.z * dt;
    t.sync();
  }
}

/* ============ 组件注册表 ============ */
export const COMPONENTS = { Transform, MeshFilter, MeshRenderer, Camera, Light, Rigidbody, Rotator };
COMPONENTS.Transform.displayName = 'Transform';
COMPONENTS.MeshFilter.displayName = 'Mesh Filter';
COMPONENTS.MeshRenderer.displayName = 'Mesh Renderer';
COMPONENTS.Camera.displayName = 'Camera';
COMPONENTS.Light.displayName = 'Light';
COMPONENTS.Rigidbody.displayName = 'Rigidbody';
COMPONENTS.Rotator.displayName = 'Rotator (Script)';

/**
 * 稳定地获取组件的类型名（用于序列化）。
 * 不能直接用 c.constructor.name —— esbuild 打包时会把 Light 重命名为 Light2 等，
 * 导致序列化出的 type 在反序列化时找不到。用 instanceof 查注册表，与变量名无关。
 */
const COMPONENT_KEYS = ['Transform', 'MeshFilter', 'MeshRenderer', 'Camera', 'Light', 'Rigidbody', 'Rotator'];
export function getComponentTypeName(c) {
  // 不用 Object.keys —— esbuild 打包时若作用域内有局部 Object 变量，Object.keys 会被改写出错
  for (const key of COMPONENT_KEYS) {
    if (COMPONENTS[key] && c instanceof COMPONENTS[key]) return key;
  }
  return c.constructor.name;
}

/** 允许 Add Component 菜单添加的组件（Transform 不可重复添加） */
export const ADDABLE_COMPONENTS = ['MeshFilter', 'MeshRenderer', 'Camera', 'Light', 'Rigidbody', 'Rotator'];

function resolveComponent(TypeOrName) {
  if (typeof TypeOrName === 'function') return TypeOrName;
  if (typeof TypeOrName === 'string') {
    if (COMPONENTS[TypeOrName]) return COMPONENTS[TypeOrName];
    return Object.values(COMPONENTS).find(c => c.displayName === TypeOrName || c.name === TypeOrName) || null;
  }
  return null;
}

/** 生成 Three.js 基础几何体 */
export function buildGeometry(type) {
  switch (type) {
    case 'Sphere':   return new THREE.SphereGeometry(0.5, 24, 16);
    case 'Cylinder': return new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
    case 'Plane':    return new THREE.PlaneGeometry(1, 1);
    case 'Capsule':  return new THREE.CapsuleGeometry(0.35, 0.5, 6, 16);
    case 'Torus':    return new THREE.TorusGeometry(0.45, 0.16, 12, 32);
    case 'Cone':     return new THREE.ConeGeometry(0.5, 1, 24);
    case 'Cube':
    default:         return new THREE.BoxGeometry(1, 1, 1);
  }
}

/** 极简事件总线（Unity 中类似 EditorApplication / EventBus 的概念） */
class EventBus {
  constructor() { this.map = new Map(); }
  on(evt, fn) {
    if (!this.map.has(evt)) this.map.set(evt, new Set());
    this.map.get(evt).add(fn);
    return () => this.off(evt, fn);
  }
  off(evt, fn) { this.map.get(evt)?.delete(fn); }
  emit(evt, payload) {
    const set = this.map.get(evt);
    if (!set) return;
    for (const fn of [...set]) { try { fn(payload); } catch (e) { console.error('[EventBus]', evt, e); } }
  }
}
export const Window_EventBus = new EventBus();
