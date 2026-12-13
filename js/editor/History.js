/**
 * History.js — 撤销/重做 + Play 模式状态隔离
 * 基于场景 JSON 快照：记录编辑态快照栈，Play 时暂存、退出时还原。
 */
import { Window_EventBus } from '../engine/Engine.js';

export class History {
  constructor(scene, state, limit = 60) {
    this.scene = scene;
    this.state = state;
    this.limit = limit;
    this.stack = [];
    this.index = -1;
    this.suspended = false;   // Play 模式期间暂停记录
    this.playSnapshot = null; // 进入 Play 前的编辑态快照
    this.playSelection = null;

    // 采集中不重复记录（程序化修改场景时触发的变更）
    this._restoring = false;

    // 用户编辑后自动记录（防抖），覆盖创建/删除/属性编辑/Gizmo 拖拽
    this._debounce = null;
    const schedule = (label) => {
      if (this.suspended || this._restoring) return;
      clearTimeout(this._debounce);
      this._debounce = setTimeout(() => this.commit(label), 220);
    };
    ['hierarchy:changed', 'gameobject:changed', 'transform:changed', 'component:added', 'component:removed', 'scene:loaded', 'scene:changed'].forEach(evt => {
      Window_EventBus.on(evt, () => schedule('编辑场景'));
    });

    window.setTimeout(() => this.commit('初始状态'), 0);
  }

  _snapshot() {
    return {
      data: this.scene.toJSON(),
      selectionName: this.state.selected ? this.state.selected.name : null,
    };
  }

  /** 记录一次快照（撤销点） */
  commit(label = '操作') {
    if (this.suspended || this._restoring) return;
    const snap = this._snapshot();
    const json = JSON.stringify(snap.data);
    // 与当前快照相同则跳过
    const cur = this.stack[this.index];
    if (cur && JSON.stringify(cur.data) === json) return;
    // 截断 redo 分支
    this.stack = this.stack.slice(0, this.index + 1);
    this.stack.push({ data: snap.data, label, sel: snap.selectionName });
    if (this.stack.length > this.limit) this.stack.shift();
    this.index = this.stack.length - 1;
    Window_EventBus.emit('history:changed', { canUndo: this.canUndo, canRedo: this.canRedo });
  }

  get canUndo() { return this.index > 0; }
  get canRedo() { return this.index < this.stack.length - 1; }

  _restore(entry) {
    if (!entry) return;
    this._restoring = true;
    this.scene.fromJSON(entry.data);
    // 恢复选中（按名称查找）
    let sel = null;
    if (entry.sel) this.scene.forEach(go => { if (go.name === entry.sel && !sel) sel = go; });
    this.state.setSelected(sel);
    this._restoring = false;
    Window_EventBus.emit('history:changed', { canUndo: this.canUndo, canRedo: this.canRedo });
  }

  undo() {
    if (!this.canUndo) return false;
    this.index--;
    this._restore(this.stack[this.index]);
    Window_EventBus.emit('console:log', { level: 'info', msg: `↶ Undo: ${this.stack[this.index + 1]?.label || ''}` });
    return true;
  }

  redo() {
    if (!this.canRedo) return false;
    this.index++;
    this._restore(this.stack[this.index]);
    Window_EventBus.emit('console:log', { level: 'info', msg: `↷ Redo: ${this.stack[this.index]?.label || ''}` });
    return true;
  }

  /** 进入 Play 前调用：保存编辑态 */
  enterPlay() {
    if (this.playSnapshot) return;
    this.playSnapshot = JSON.stringify(this.scene.toJSON());
    this.playSelection = this.state.selected ? this.state.selected.name : null;
    this.suspended = true;
  }

  /** 退出 Play 后调用：还原编辑态 */
  exitPlay() {
    this.suspended = false;
    if (!this.playSnapshot) return;
    this._restoring = true;
    this.scene.fromJSON(JSON.parse(this.playSnapshot));
    let sel = null;
    if (this.playSelection) this.scene.forEach(go => { if (go.name === this.playSelection && !sel) sel = go; });
    this.state.setSelected(sel);
    this.playSnapshot = null;
    this.playSelection = null;
    this._restoring = false;
    Window_EventBus.emit('console:log', { level: 'info', msg: '场景已还原到编辑态' });
  }
}
