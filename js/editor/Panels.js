/**
 * Panels.js — Console 控制台、Project 资源面板、底部标签切换。
 */
import { Window_EventBus } from '../engine/Engine.js';

export class ConsolePanel {
  constructor(state) {
    this.state = state;
    this.list = document.getElementById('console-list');
    this.badge = document.getElementById('console-badge');
    this.entries = [];
    this.filter = 'all';

    document.getElementById('console-clear').addEventListener('click', () => { this.entries = []; this.render(); });
    document.querySelectorAll('[data-log]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-log]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active'); this.filter = btn.dataset.log; this.render();
      });
    });

    Window_EventBus.on('console:log', (e) => this.log(e.level || 'info', e.msg));
    this.log('success', 'MiniUnity Engine v1.0.0 ready');
    this.log('info', 'SampleScene loaded — 8 objects');
  }

  log(level, msg) {
    const t = new Date();
    const time = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}`;
    this.entries.push({ level, msg, time });
    if (this.entries.length > 300) this.entries.shift();
    this.render();
  }

  render() {
    const shown = this.entries.filter(e => this.filter === 'all' || e.level === this.filter);
    this.list.innerHTML = '';
    const icons = { info: 'ℹ', warn: '⚠', error: '✖', success: '✓' };
    shown.forEach(e => {
      const row = document.createElement('div');
      row.className = `console-entry ${e.level}`;
      row.innerHTML = `<span class="ce-icon">${icons[e.level] || '·'}</span><span class="ce-msg"></span><span class="ce-time">${e.time}</span>`;
      row.querySelector('.ce-msg').textContent = e.msg;
      this.list.appendChild(row);
    });
    this.list.scrollTop = this.list.scrollHeight;
    const errs = this.entries.filter(e => e.level === 'error').length;
    this.badge.textContent = errs || this.entries.length;
    this.badge.classList.toggle('has-error', errs > 0);
  }
}

export class ProjectPanel {
  constructor(state) {
    this.state = state;
    this.previewBox = document.getElementById('asset-preview-box');
    this.previewInfo = document.getElementById('asset-preview-info');
    const icons = { cube: '◼', sphere: '●', cylinder: '▮', plane: '▬', capsule: '⬤', light: '☀', camera: '▣' };
    const labels = { cube: 'Cube.prefab', sphere: 'Sphere.prefab', cylinder: 'Cylinder.prefab', plane: 'Plane.prefab', capsule: 'Capsule.prefab', light: 'Light.prefab', camera: 'Camera.prefab' };

    document.querySelectorAll('.assets-item').forEach(item => {
      item.addEventListener('click', () => {
        document.querySelectorAll('.assets-item').forEach(i => i.classList.remove('selected'));
        item.classList.add('selected');
        const key = item.dataset.asset;
        this.previewBox.textContent = icons[key];
        this.previewInfo.textContent = labels[key] + ' — 双击层级创建';
      });
      item.addEventListener('dblclick', () => {
        const key = item.dataset.asset;
        Window_EventBus.emit('action:createFromPrefab', key);
      });
    });
  }
}

export function initBottomTabs() {
  document.querySelectorAll('.bottom-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.bottom-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.bottom-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      const id = tab.dataset.tab;
      document.getElementById('tab-' + id)?.classList.add('active');
      const bottom = document.getElementById('bottom-panel');
      if (bottom.classList.contains('collapsed')) bottom.classList.remove('collapsed');
      // 手机端：点击底部标签时展开资源区
      if (window.innerWidth <= 820) {
        document.getElementById('app').dataset.mobile = 'project';
        document.querySelectorAll('.mobile-nav-btn').forEach(b => b.classList.toggle('active', b.dataset.panel === 'project'));
      }
      Window_EventBus.emit('view:resized');
    });
  });
  document.getElementById('bottom-toggle').addEventListener('click', () => {
    document.getElementById('bottom-panel').classList.toggle('collapsed');
  });
}
