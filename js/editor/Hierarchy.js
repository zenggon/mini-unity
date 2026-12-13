/**
 * Hierarchy.js — 层级面板：显示场景 GameObject 树，支持选择、搜索、显隐、删除。
 */
import { Window_EventBus } from '../engine/Engine.js';

export class Hierarchy {
  constructor(scene, state) {
    this.scene = scene;
    this.state = state;
    this.tree = document.getElementById('hierarchy-tree');
    this.count = document.getElementById('hierarchy-count');
    this.search = document.getElementById('hierarchy-search');
    this.collapsed = new Set();

    this.search.addEventListener('input', () => this.render());
    document.getElementById('hierarchy-add').addEventListener('click', (e) => {
      Window_EventBus.emit('menu:open', { name: 'gameobject', x: e.clientX, y: e.clientY });
    });
    this.tree.addEventListener('keydown', (e) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (this.state.selected) { e.preventDefault(); Window_EventBus.emit('action:delete', this.state.selected); }
      }
    });

    const refresh = () => this.render();
    ['hierarchy:changed', 'scene:loaded', 'gameobject:changed', 'selection:changed', 'component:added', 'component:removed'].forEach(evt => Window_EventBus.on(evt, refresh));
    this.render();
  }

  _icon(go) {
    if (go.getComponent('Camera')) return '▣';
    if (go.getComponent('Light')) return '☀';
    if (go.getComponent('MeshFilter')) return '◼';
    return '◇';
  }

  render() {
    const q = this.search.value.trim().toLowerCase();
    this.tree.innerHTML = '';
    let total = 0;
    const renderNode = (go, depth) => {
      total++;
      const match = !q || go.name.toLowerCase().includes(q);
      const children = go.transform.children.map(c => c.gameObject);
      const childHasMatch = (node) => node.name.toLowerCase().includes(q) || node.transform.children.some(c => childHasMatch(c.gameObject));
      if (q && !match && !children.some(childHasMatch)) return;

      const row = document.createElement('div');
      row.className = 'tree-node';
      if (this.state.selected === go) row.classList.add('selected');
      if (!go.activeSelf) row.classList.add('hidden-obj');
      row.style.paddingLeft = (4 + depth * 14) + 'px';
      row.dataset.id = go.instanceID;

      const hasChildren = children.length > 0;
      const key = go.instanceID;
      const isCollapsed = this.collapsed.has(key) && !q;
      const twisty = document.createElement('span');
      twisty.className = 'tree-twisty' + (hasChildren ? '' : ' empty');
      twisty.textContent = hasChildren ? (isCollapsed ? '▶' : '▾') : '·';
      twisty.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.collapsed.has(key)) this.collapsed.delete(key); else this.collapsed.add(key);
        this.render();
      });

      const icon = document.createElement('span');
      icon.className = 'tree-icon';
      icon.textContent = this._icon(go);

      const label = document.createElement('span');
      label.className = 'tree-label';
      label.textContent = go.name;
      label.title = go.name;

      const eye = document.createElement('span');
      eye.className = 'tree-eye';
      eye.textContent = go.activeSelf ? '👁' : '⊘';
      eye.title = '切换激活状态';
      eye.addEventListener('click', (e) => { e.stopPropagation(); go.setActive(!go.activeSelf); });

      row.append(twisty, icon, label, eye);
      row.addEventListener('click', () => this.state.setSelected(go));
      row.addEventListener('dblclick', () => { this.state.setSelected(go); Window_EventBus.emit('action:frame'); });
      this.tree.appendChild(row);

      if (hasChildren && !isCollapsed) children.forEach(c => renderNode(c, depth + 1));
    };
    this.scene.rootObjects.forEach(go => renderNode(go, 0));
    this.count.textContent = `${this.scene.count} objects`;
  }
}
