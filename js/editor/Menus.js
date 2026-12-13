/**
 * Menus.js — 顶部菜单栏下拉与所有命令的分发中心。
 */
import { Window_EventBus } from '../engine/Engine.js';

const MENUS = {
  file: [
    { label: 'Build Game (HTML)', icon: '🚀', key: 'Ctrl+B', cmd: 'game:build', highlight: true },
    { label: 'Build for Mobile (Capacitor)', icon: '📱', cmd: 'game:buildMobile' },
    { sep: true },
    { label: 'New Scene', icon: '📄', key: 'Ctrl+N', cmd: 'scene:new' },
    { label: 'Save Scene', icon: '💾', key: 'Ctrl+S', cmd: 'scene:save' },
    { sep: true },
    { label: 'Export Scene (JSON)', icon: '⬇', cmd: 'scene:export' },
    { label: 'Import Scene (JSON)', icon: '⬆', cmd: 'scene:import' },
    { sep: true },
    { label: 'Load Sample Scene', icon: '↺', cmd: 'scene:sample' },
  ],
  edit: [
    { label: 'Duplicate', icon: '⧉', key: 'Ctrl+D', cmd: 'action:duplicate' },
    { label: 'Delete', icon: '🗑', key: 'Del', cmd: 'action:deleteSelected' },
    { sep: true },
    { label: 'Rename', icon: '✎', key: 'F2', cmd: 'action:rename' },
    { label: 'Frame Selected', icon: '◎', key: 'F', cmd: 'action:frame' },
  ],
  gameobject: [
    { label: 'Create Empty', icon: '◇', key: 'Ctrl+Shift+N', cmd: 'create:empty' },
    { sep: true },
    { label: '3D Object', icon: '▦', header: true },
    { label: 'Cube', icon: '◼', cmd: 'create:Cube', indent: true },
    { label: 'Sphere', icon: '●', cmd: 'create:Sphere', indent: true },
    { label: 'Cylinder', icon: '▮', cmd: 'create:Cylinder', indent: true },
    { label: 'Capsule', icon: '⬤', cmd: 'create:Capsule', indent: true },
    { label: 'Plane', icon: '▬', cmd: 'create:Plane', indent: true },
    { label: 'Torus', icon: '◎', cmd: 'create:Torus', indent: true },
    { label: 'Cone', icon: '▲', cmd: 'create:Cone', indent: true },
    { sep: true },
    { label: 'Light', icon: '☀', cmd: 'create:Light' },
    { label: 'Camera', icon: '▣', cmd: 'create:Camera' },
  ],
  component: [
    { label: 'Mesh Filter', icon: '▦', cmd: 'component:MeshFilter' },
    { label: 'Mesh Renderer', icon: '◈', cmd: 'component:MeshRenderer' },
    { label: 'Camera', icon: '▣', cmd: 'component:Camera' },
    { label: 'Light', icon: '☀', cmd: 'component:Light' },
    { sep: true },
    { label: 'Rigidbody', icon: '⬡', cmd: 'component:Rigidbody' },
    { label: 'Rotator (Script)', icon: '⚙', cmd: 'component:Rotator' },
  ],
  window: [
    { label: 'Hierarchy', icon: '☰', cmd: 'window:hierarchy' },
    { label: 'Inspector', icon: '◈', cmd: 'window:inspector' },
    { label: 'Console', icon: '›_', cmd: 'window:console' },
    { label: 'Project', icon: '📁', cmd: 'window:project' },
  ],
  help: [
    { label: 'About MiniUnity', icon: 'ⓘ', cmd: 'help:about' },
    { label: 'Keyboard Shortcuts', icon: '⌨', cmd: 'help:shortcuts' },
  ],
  inspector: [
    { label: 'Reset Component', icon: '↺', cmd: 'inspector:reset' },
    { sep: true },
    { label: 'Copy All Components', icon: '⧉', cmd: 'inspector:copy', key: 'Ctrl+Shift+C' },
    { label: 'Paste Components', icon: '📋', cmd: 'inspector:paste', key: 'Ctrl+Shift+V' },
  ],
};

export class Menus {
  constructor() {
    this.dropdown = document.getElementById('dropdown');
    this.currentMenu = null;
    this.contextGO = null;

    document.querySelectorAll('.menu').forEach(menu => {
      const trigger = menu.querySelector('.menu-trigger');
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const name = menu.dataset.menu;
        if (this.currentMenu === name && !this.dropdown.hidden) { this.close(); return; }
        const r = trigger.getBoundingClientRect();
        this.open(name, r.left, r.bottom + 2);
      });
      trigger.addEventListener('mouseenter', () => {
        if (!this.dropdown.hidden && this.currentMenu) {
          const r = trigger.getBoundingClientRect();
          this.open(menu.dataset.menu, r.left, r.bottom + 2);
        }
      });
    });

    document.addEventListener('click', () => this.close());
    this.dropdown.addEventListener('click', e => e.stopPropagation());

    Window_EventBus.on('menu:open', ({ name, x, y, go }) => {
      this.contextGO = go || null;
      this.open(name, x, y);
    });
  }

  open(name, x, y) {
    const items = MENUS[name];
    if (!items) return;
    this.currentMenu = name;
    this.dropdown.innerHTML = '';
    items.forEach(item => {
      if (item.sep) {
        const s = document.createElement('div'); s.className = 'dropdown-sep'; this.dropdown.appendChild(s); return;
      }
      const row = document.createElement('div');
      row.className = 'dropdown-item' + (item.highlight ? ' highlight' : '');
      if (item.indent) row.style.paddingLeft = '28px';
      row.innerHTML = `<span class="dd-icon">${item.icon || ''}</span><span>${item.label}</span>${item.key ? `<span class="dd-key">${item.key}</span>` : ''}`;
      if (item.header) { row.style.color = 'var(--text-dim)'; row.style.fontSize = '10px'; row.style.cursor = 'default'; }
      else row.addEventListener('click', () => {
        this.close();
        Window_EventBus.emit('command', { cmd: item.cmd, go: this.contextGO });
      });
      this.dropdown.appendChild(row);
    });
    this.dropdown.hidden = false;
    // 防止越界
    const dw = this.dropdown.offsetWidth, dh = this.dropdown.offsetHeight;
    if (x + dw > window.innerWidth) x = window.innerWidth - dw - 6;
    if (y + dh > window.innerHeight) y = Math.max(4, y - dh - 30);
    this.dropdown.style.left = x + 'px';
    this.dropdown.style.top = y + 'px';
    document.querySelectorAll('.menu').forEach(m => m.classList.toggle('open', m.dataset.menu === name));
  }

  close() {
    this.dropdown.hidden = true;
    this.currentMenu = null;
    document.querySelectorAll('.menu').forEach(m => m.classList.remove('open'));
  }
}
