/**
 * Application.js — 运行时（Play Mode）控制
 * 模仿 Unity 的 EditorApplication.isPlaying / isPaused / Step。
 */
import { Window_EventBus } from './Engine.js';

export const Application = {
  isPlaying: false,
  isPaused: false,
  time: 0,
  deltaTime: 0,
  targetFrameRate: 60,

  play() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.isPaused = false;
    this.time = 0;
    Window_EventBus.emit('playmode:changed', { playing: true, paused: false });
    Window_EventBus.emit('console:log', { level: 'info', msg: '▶ Entered Play Mode' });
  },

  pause() {
    if (!this.isPlaying) return;
    this.isPaused = !this.isPaused;
    Window_EventBus.emit('playmode:changed', { playing: true, paused: this.isPaused });
    Window_EventBus.emit('console:log', { level: 'info', msg: this.isPaused ? '⏸ Paused' : '▶ Resumed' });
  },

  stop() {
    if (!this.isPlaying && !this.isPaused) return;
    this.isPlaying = false;
    this.isPaused = false;
    this.time = 0;
    Window_EventBus.emit('playmode:changed', { playing: false, paused: false });
    Window_EventBus.emit('console:log', { level: 'info', msg: '■ Exited Play Mode' });
  },

  toggle() { this.isPlaying ? this.stop() : this.play(); },

  /** 单步：临时推进一帧 */
  step() {
    if (!this.isPlaying) this.play();
    this.isPaused = true;
    Window_EventBus.emit('playmode:step');
    Window_EventBus.emit('playmode:changed', { playing: true, paused: true });
  },
};
