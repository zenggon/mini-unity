/**
 * Math.js — 轻量数学库
 * 遵循 Unity 命名习惯（Vector3 / Quaternion / Mathf），自研实现，无外部依赖。
 */

export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; this._onChange = null; }
  /** 绑定变更回调（Transform 用它自动同步到 Three.js 节点） */
  setOnChange(fn) { this._onChange = fn; return this; }
  _changed() { if (this._onChange) this._onChange(); }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; this._changed(); return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; this._changed(); return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; this._changed(); return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; this._changed(); return this; }
  scale(s) { this.x *= s; this.y *= s; this.z *= s; this._changed(); return this; }
  get magnitude() { return Math.hypot(this.x, this.y, this.z); }
  normalize() {
    const m = this.magnitude || 1;
    this.x /= m; this.y /= m; this.z /= m; return this;
  }
  toArray() { return [this.x, this.y, this.z]; }
  static zero() { return new Vector3(0, 0, 0); }
  static one() { return new Vector3(1, 1, 1); }
  static fromArray(a) { return new Vector3(a[0] || 0, a[1] || 0, a[2] || 0); }
  toString(precision = 2) { return `(${this.x.toFixed(precision)}, ${this.y.toFixed(precision)}, ${this.z.toFixed(precision)})`; }
}

/** 欧拉角（角度制，匹配 Unity Inspector 的 Rotation 显示） */
export class Vector3Euler extends Vector3 {
  toRadians() { return new Vector3(this.x * Mathf.D2R, this.y * Mathf.D2R, this.z * Mathf.D2R); }
  static fromRadians(r) { return new Vector3Euler(r.x * Mathf.R2D, r.y * Mathf.R2D, r.z * Mathf.R2D); }
}

export class Color {
  constructor(r = 1, g = 1, b = 1, a = 1) { this.r = r; this.g = g; this.b = b; this.a = a; }
  static fromHex(hex) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return new Color(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, h.length === 8 ? (n & 255) / 255 : 1);
  }
  toHex() {
    const c = v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
    return '#' + c(this.r) + c(this.g) + c(this.b);
  }
  clone() { return new Color(this.r, this.g, this.b, this.a); }
}

export const Mathf = {
  D2R: Math.PI / 180,
  R2D: 180 / Math.PI,
  clamp(v, min, max) { return Math.max(min, Math.min(max, v)); },
  lerp(a, b, t) { return a + (b - a) * t; },
  approx(a, b, eps = 1e-5) { return Math.abs(a - b) < eps; },
  round(v, p = 2) { const f = 10 ** p; return Math.round(v * f) / f; },
};
