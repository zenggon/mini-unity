/**
 * Inspector.js — 检视面板：编辑选中 GameObject 的名称、激活状态与所有组件属性。
 */
import { Transform, MeshFilter, MeshRenderer, Camera, Light, Rigidbody, Rotator, ADDABLE_COMPONENTS, Window_EventBus, getComponentTypeName } from '../engine/Engine.js';
import { Color, Vector3 } from '../engine/Math.js';

export class Inspector {
  constructor(scene, state) {
    this.scene = scene;
    this.state = state;
    this.root = document.getElementById('inspector-content');
    this.collapsed = new Set();
    this.locked = false;
    this.lockedGO = null;

    document.getElementById('inspector-lock').addEventListener('click', (e) => {
      this.locked = !this.locked;
      this.lockedGO = this.state.selected;
      e.currentTarget.classList.toggle('active', this.locked);
      this.render();
    });
    document.getElementById('inspector-menu').addEventListener('click', (e) => {
      Window_EventBus.emit('menu:open', { name: 'inspector', x: e.clientX, y: e.clientY });
    });

    const refresh = () => this.render();
    ['selection:changed', 'gameobject:changed', 'component:added', 'component:removed', 'transform:changed', 'scene:loaded'].forEach(evt => Window_EventBus.on(evt, refresh));
    this.render();
  }

  get target() { return this.locked ? this.lockedGO : this.state.selected; }

  /** 复制选中物体的所有组件（除 Transform）到剪贴板 */
  copyComponents() {
    const go = this.target;
    if (!go) { Window_EventBus.emit('console:log', { level: 'warn', msg: '没有选中物体，无法复制组件' }); return; }
    const data = go.components.filter(c => !(c instanceof Transform)).map(c => this._serializeComp(c));
    Inspector._clipboard = data;
    Window_EventBus.emit('console:log', { level: 'info', msg: `已复制 ${data.length} 个组件` });
  }

  /** 把剪贴板组件粘贴到选中物体 */
  pasteComponents() {
    const go = this.target;
    if (!go) { Window_EventBus.emit('console:log', { level: 'warn', msg: '没有选中物体，无法粘贴组件' }); return; }
    const clip = Inspector._clipboard;
    if (!clip || !clip.length) { Window_EventBus.emit('console:log', { level: 'warn', msg: '剪贴板为空' }); return; }
    let n = 0;
    for (const d of clip) {
      const def = { MeshFilter, MeshRenderer, Camera, Light, Rigidbody, Rotator }[d.type];
      if (!def || go.getComponent(def)) continue;
      const comp = def === Light ? go.AddComponent(Light, d.lightType || 'Directional') : go.AddComponent(def);
      if (comp) { this._applyComp(comp, d); n++; }
    }
    Window_EventBus.emit('console:log', { level: 'success', msg: `已粘贴 ${n} 个组件到 ${go.name}` });
    this.render();
  }

  _serializeComp(c) {
    const d = { type: getComponentTypeName(c) };
    if (c instanceof MeshFilter) d.primitiveType = c.primitiveType;
    if (c instanceof MeshRenderer) {
      d.color = c.material.color.toHex(); d.metalness = c.material.metalness; d.roughness = c.material.roughness; d.wireframe = c.material.wireframe;
    }
    if (c instanceof Camera) { d.fieldOfView = c.fieldOfView; d.nearClipPlane = c.nearClipPlane; d.farClipPlane = c.farClipPlane; }
    if (c instanceof Light) { d.lightType = c.type; d.color = c.color.toHex(); d.intensity = c.intensity; d.range = c.range; d.spotAngle = c.spotAngle; d.castShadows = c.castShadows; }
    if (c instanceof Rigidbody) { d.mass = c.mass; d.useGravity = c.useGravity; d.isKinematic = c.isKinematic; }
    if (c instanceof Rotator) d.speed = c.speed.toArray();
    return d;
  }

  _applyComp(comp, d) {
    if (comp instanceof MeshFilter) { comp.primitiveType = d.primitiveType || 'Cube'; comp.rebuild(); }
    if (comp instanceof MeshRenderer) { if (d.color) comp.setColor(d.color); comp.material.metalness = d.metalness ?? 0.1; comp.material.roughness = d.roughness ?? 0.65; comp.material.wireframe = !!d.wireframe; comp._refreshMaterial(); }
    if (comp instanceof Camera) { comp.fieldOfView = d.fieldOfView ?? 60; comp.nearClipPlane = d.nearClipPlane ?? 0.1; comp.farClipPlane = d.farClipPlane ?? 1000; comp.apply(); }
    if (comp instanceof Light) { comp.color = Color.fromHex(d.color || '#fff5d6'); comp.intensity = d.intensity ?? 1.2; comp.range = d.range ?? 10; comp.spotAngle = d.spotAngle ?? 45; comp.castShadows = d.castShadows !== false; comp.apply(); }
    if (comp instanceof Rigidbody) { comp.mass = d.mass ?? 1; comp.useGravity = d.useGravity !== false; comp.isKinematic = !!d.isKinematic; }
    if (comp instanceof Rotator) comp.speed.copy(Vector3.fromArray(d.speed));
  }

  render() {
    const go = this.target;
    this.root.innerHTML = '';
    if (!go) {
      this.root.innerHTML = `<div class="inspector-empty"><div class="empty-icon">⬡</div><p>未选中任何物体</p><span>在 Hierarchy 或 Scene 视图中选择一个 GameObject</span></div>`;
      return;
    }

    // 头部：图标 + 名称 + Active
    const header = el('div', 'inspector-header');
    const icon = el('div', 'inspector-icon'); icon.textContent = '◼'; header.appendChild(icon);
    const nameInput = el('input', 'inspector-name-input');
    nameInput.type = 'text'; nameInput.value = go.name;
    nameInput.addEventListener('change', () => { go.name = nameInput.value || 'GameObject'; Window_EventBus.emit('hierarchy:changed'); });
    nameInput.addEventListener('keydown', e => e.stopPropagation());
    header.appendChild(nameInput);
    const chkWrap = el('label', 'inspector-chk');
    const chk = el('input'); chk.type = 'checkbox'; chk.checked = go.activeSelf;
    chk.addEventListener('change', () => go.setActive(chk.checked));
    chkWrap.append(chk, document.createTextNode('Active'));
    header.appendChild(chkWrap);
    this.root.appendChild(header);

    // 组件
    go.components.forEach(comp => this.root.appendChild(this._component(go, comp)));

    // Add Component
    const addWrap = el('div', 'add-component-wrap');
    const addBtn = el('button', 'btn-add-component', '＋  Add Component');
    addBtn.addEventListener('click', (e) => {
      Window_EventBus.emit('menu:open', { name: 'component', x: e.clientX, y: e.clientY, go });
    });
    addWrap.appendChild(addBtn);
    this.root.appendChild(addWrap);
  }

  _component(go, comp) {
    const ctor = comp.constructor;
    const box = el('div', 'component');
    const head = el('div', 'component-head');
    const icon = el('span', 'comp-icon');
    icon.textContent = this._compIcon(ctor);
    const name = el('span', 'comp-name'); name.textContent = ctor.displayName || comp.name;
    const toggle = el('span', 'comp-toggle'); toggle.textContent = this.collapsed.has(comp.instanceID) ? '▸' : '▾';
    head.append(icon, name, toggle);
    if (comp !== comp.gameObject.transform && 'enabled' in comp && typeof comp.enabled === 'boolean') {
      const en = el('input', 'checkbox-field'); en.type = 'checkbox'; en.checked = comp.enabled;
      en.addEventListener('change', () => { comp.enabled = en.checked; });
      head.appendChild(en);
    }
    head.addEventListener('click', (e) => {
      if (e.target === en) return;
      const k = comp.instanceID;
      if (this.collapsed.has(k)) this.collapsed.delete(k); else this.collapsed.add(k);
      this.render();
    });
    box.appendChild(head);

    const body = el('div', 'component-body');
    if (this.collapsed.has(comp.instanceID)) box.classList.add('collapsed');

    if (comp instanceof Transform) this._transformProps(body, comp);
    else if (comp instanceof MeshFilter) this._meshFilterProps(body, comp);
    else if (comp instanceof MeshRenderer) this._meshRendererProps(body, comp);
    else if (comp instanceof Camera) this._cameraProps(body, comp);
    else if (comp instanceof Light) this._lightProps(body, comp);
    else if (comp instanceof Rigidbody) this._rigidbodyProps(body, comp);
    else if (comp instanceof Rotator) this._rotatorProps(body, comp);

    box.appendChild(body);
    return box;
  }

  _compIcon(ctor) {
    if (ctor === Transform) return '⟲';
    if (ctor === MeshFilter) return '▦';
    if (ctor === MeshRenderer) return '◈';
    if (ctor === Camera) return '▣';
    if (ctor === Light) return '☀';
    if (ctor === Rigidbody) return '⬡';
    if (ctor === Rotator) return '⚙';
    return '◇';
  }

  _vecRow(body, label, vec, onChange, rotation = false) {
    const row = el('div', 'prop-row');
    const lbl = el('div', 'prop-label'); lbl.textContent = label; row.appendChild(lbl);
    const fields = el('div', 'prop-fields');
    ['x', 'y', 'z'].forEach(axis => {
      const field = el('div', 'vec-field');
      const a = el('span', `vec-axis ${axis}`); a.textContent = axis.toUpperCase();
      const inp = el('input'); inp.type = 'number'; inp.step = rotation ? '1' : '0.1';
      inp.value = formatNum(vec[axis]);
      inp.addEventListener('keydown', e => e.stopPropagation());
      inp.addEventListener('change', () => {
        const v = parseFloat(inp.value); if (isNaN(v)) { inp.value = formatNum(vec[axis]); return; }
        vec[axis] = v; onChange();
      });
      field.append(a, inp); fields.appendChild(field);
    });
    row.appendChild(fields); body.appendChild(row);
  }

  _transformProps(body, t) {
    const changed = () => { t.sync(); Window_EventBus.emit('transform:changed', t.gameObject); };
    this._vecRow(body, 'Position', t.localPosition, changed);
    this._vecRow(body, 'Rotation', t.localRotation, changed, true);
    this._vecRow(body, 'Scale', t.localScale, changed);
  }

  _meshFilterProps(body, mf) {
    const row = el('div', 'prop-row');
    row.appendChild(labelCell('Mesh'));
    const sel = el('select', 'select-field');
    ['Cube', 'Sphere', 'Cylinder', 'Plane', 'Capsule', 'Torus', 'Cone'].forEach(t => {
      const o = el('option'); o.value = t; o.textContent = t; if (mf.primitiveType === t) o.selected = true; sel.appendChild(o);
    });
    sel.addEventListener('change', () => { mf.primitiveType = sel.value; mf.rebuild(); this.render(); });
    row.appendChild(sel); body.appendChild(row);
    const info = el('div', 'prop-row');
    info.appendChild(labelCell('Vertices'));
    const v = el('div', 'prop-fields'); const vv = el('span'); vv.style.color = 'var(--text-dim)';
    vv.textContent = mf._geometry?.attributes?.position?.count ?? 0; v.appendChild(vv); info.appendChild(v); body.appendChild(info);
  }

  _meshRendererProps(body, mr) {
    const row = el('div', 'prop-row'); row.appendChild(labelCell('Color'));
    const fields = el('div', 'prop-fields');
    const color = el('input', 'color-field'); color.type = 'color'; color.value = mr.material.color.toHex();
    color.addEventListener('input', () => mr.setColor(color.value));
    fields.appendChild(color); row.appendChild(fields); body.appendChild(row);

    this._sliderRow(body, 'Metalness', mr.material.metalness, 0, 1, 0.01, v => { mr.material.metalness = v; mr._refreshMaterial(); });
    this._sliderRow(body, 'Smoothness', 1 - mr.material.roughness, 0, 1, 0.01, v => { mr.material.roughness = 1 - v; mr._refreshMaterial(); });

    const wr = el('div', 'prop-row'); wr.appendChild(labelCell('Wireframe'));
    const wf = el('div', 'prop-fields'); const chk = el('input', 'checkbox-field'); chk.type = 'checkbox'; chk.checked = mr.material.wireframe;
    chk.addEventListener('change', () => { mr.material.wireframe = chk.checked; mr._refreshMaterial(); });
    wf.appendChild(chk); wr.appendChild(wf); body.appendChild(wr);
  }

  _cameraProps(body, cam) {
    this._numRow(body, 'Field of View', cam.fieldOfView, v => { cam.fieldOfView = v; cam.apply(); });
    this._numRow(body, 'Near Clip', cam.nearClipPlane, v => { cam.nearClipPlane = v; cam.apply(); });
    this._numRow(body, 'Far Clip', cam.farClipPlane, v => { cam.farClipPlane = v; cam.apply(); });
  }

  _lightProps(body, l) {
    const row = el('div', 'prop-row'); row.appendChild(labelCell('Type'));
    const sel = el('select', 'select-field');
    ['Directional', 'Point', 'Spot'].forEach(t => { const o = el('option'); o.value = t; o.textContent = t; if (l.type === t) o.selected = true; sel.appendChild(o); });
    sel.addEventListener('change', () => { l.type = sel.value; l.apply(); this.render(); });
    row.appendChild(sel); body.appendChild(row);

    const cr = el('div', 'prop-row'); cr.appendChild(labelCell('Color'));
    const cf = el('div', 'prop-fields'); const color = el('input', 'color-field'); color.type = 'color'; color.value = l.color.toHex();
    color.addEventListener('input', () => { l.color = Color.fromHex(color.value); l.apply(); });
    cf.appendChild(color); cr.appendChild(cf); body.appendChild(cr);

    this._sliderRow(body, 'Intensity', l.intensity, 0, 5, 0.05, v => { l.intensity = v; if (l._light) l._light.intensity = v; });
    if (l.type !== 'Directional') this._numRow(body, 'Range', l.range, v => { l.range = v; l.apply(); });
    if (l.type === 'Spot') this._numRow(body, 'Spot Angle', l.spotAngle, v => { l.spotAngle = v; l.apply(); });
  }

  _rigidbodyProps(body, rb) {
    this._numRow(body, 'Mass', rb.mass, v => rb.mass = v);
    const wr = el('div', 'prop-row'); wr.appendChild(labelCell('Use Gravity'));
    const wf = el('div', 'prop-fields'); const chk = el('input', 'checkbox-field'); chk.type = 'checkbox'; chk.checked = rb.useGravity;
    chk.addEventListener('change', () => rb.useGravity = chk.checked); wf.appendChild(chk); wr.appendChild(wf); body.appendChild(wr);
  }

  _rotatorProps(body, r) {
    this._vecRow(body, 'Speed', r.speed, () => {}, true);
    const info = el('div', 'prop-row'); const tip = el('span'); tip.style.cssText = 'color:var(--text-dim);font-size:10px;';
    tip.textContent = 'Play 模式下每帧按该速度旋转（度/秒）'; info.appendChild(tip); body.appendChild(info);
  }

  _numRow(body, label, value, onChange) {
    const row = el('div', 'prop-row'); row.appendChild(labelCell(label));
    const fields = el('div', 'prop-fields');
    const inp = el('input', 'scalar-field'); inp.type = 'number'; inp.step = '0.1'; inp.value = formatNum(value);
    inp.addEventListener('keydown', e => e.stopPropagation());
    inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (!isNaN(v)) onChange(v); });
    fields.appendChild(inp); row.appendChild(fields); body.appendChild(row);
  }

  _sliderRow(body, label, value, min, max, step, onChange) {
    const row = el('div', 'prop-row'); row.appendChild(labelCell(label));
    const fields = el('div', 'prop-fields');
    const inp = el('input', 'scalar-field'); inp.type = 'number'; inp.step = step; inp.min = min; inp.max = max; inp.value = formatNum(value);
    inp.addEventListener('keydown', e => e.stopPropagation());
    inp.addEventListener('change', () => { const v = Math.max(min, Math.min(max, parseFloat(inp.value))); if (!isNaN(v)) onChange(v); });
    fields.appendChild(inp); row.appendChild(fields); body.appendChild(row);
  }
}

/* ---------- helpers ---------- */
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function labelCell(text) { const d = el('div', 'prop-label'); d.textContent = text; return d; }
function formatNum(v) { return Math.abs(v % 1) < 1e-6 ? String(Math.round(v)) : Number(v.toFixed(3)).toString(); }
