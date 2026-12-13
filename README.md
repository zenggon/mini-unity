# MiniUnity 引擎

> 一个**开源 · 轻量 · 跨平台**的 Unity 风格 3D 游戏引擎。保留 Unity 的命名、概念、功能与编辑器 UI，重新自研实现，可打包到手机运行。

![MIT License](https://img.shields.io/badge/license-MIT-green.svg)

![Three.js](https://img.shields.io/badge/render-Three.js%200.170-blue.svg)

![Platform](https://img.shields.io/badge/platform-Web%20%7C%20Android%20%7C%20iOS-orange.svg)

---

## 为什么做 MiniUnity（开发初衷）

### 起点：一个"不太现实"的问题

这个项目始于一个朴素的念头：**能不能把 Unity 那样的 3D 创作工具，装进口袋里？**

Unity 足够强大，但它是闭源商业软件——你读不到它的源码，改不了它的内核，它的编辑器也从未打算跑在手机上。而对很多开发者、学生和独立创作者来说，"做一个 3D 小游戏"这件事，不该先被一台高性能电脑和一份商业授权挡在门外。

于是我们决定：**不抄袭、不魔改，从零写一套"Unity 味道"的引擎。**

### 三个坚持

> **1. 开源，让工具不再是黑盒。**  
> 对象模型、场景管理、编辑器逻辑的每一行都可以读、可以改、可以贡献。理解一个引擎最好的方式，就是拥有一个能完整读懂的引擎。

> **2. 轻量，让创作随时随地。**  
> 双击一个 HTML 文件就能打开完整编辑器；单文件约 1.1MB；无需安装、无需构建、无需联网。手机浏览器或打包成 App 都能跑。我们把"打开就能用"当作核心功能，而不是附带优势。

> **3. Unity 风格，降低上手的台阶。**  
> `GameObject`、`Transform`、`Inspector`、`Play`……熟悉的概念被完整保留，让有 Unity 经验的人零成本上手，也让初学者在真正引擎的语境里学习组件式开发。

### 我们刻意不做的事

- **不复制 Unity 一行代码** —— 只借鉴公开的设计理念与命名，全部自研实现。
- **不堆砌 3A 特性** —— 没有全局光照、物理引擎的野心，先做好"小而正确"的核心。
- **不引入沉重工具链** —— 无 Webpack、无 Vite，源码即运行，打包只需一条 esbuild 命令。

MiniUnity 不是要取代谁。它想证明的是：**一个开源、轻量、手机可运行的 3D 引擎，是完全可行的。** 如果你也有同样的念头，欢迎 Star、Fork，一起把它做得更好。

## 它是什么

MiniUnity 不是对 Unity 的复制或修改——Unity 是闭源商业软件，且其编辑器无法运行在手机上。MiniUnity 做的是：

| Unity 的概念                                         | MiniUnity 的实现                                        |
| ------------------------------------------------- | ---------------------------------------------------- |
| GameObject / Component 组件系统                       | ✅ 自研 `GameObject`、`Component`、`Transform` 体系         |
| Hierarchy / Inspector / Scene / Project / Console | ✅ 完整复刻编辑器五大面板                                        |
| Mesh / Material / Camera / Light                  | ✅ `MeshFilter`、`MeshRenderer`、`Camera`、`Light` 组件    |
| Play / Pause / Step 运行模式                          | ✅ `Application` 运行时 + 组件 `update()` 驱动，**退出自动还原编辑态** |
| MonoBehaviour 脚本                                  | ✅ 组件式 `update(dt)` 生命周期（如 `Rotator`）                 |
| 场景序列化 (`.unity` 场景)                               | ✅ JSON 场景格式，可保存/加载/导入/导出                             |
| Undo / Redo                                       | ✅ 场景快照式撤销/重做（60 步，Ctrl+Z / Ctrl+Y）                   |
| 组件复制 / 粘贴                                         | ✅ 跨物体复制所有组件及参数（Ctrl+Shift+C / V）                     |
| Gizmo 变换工具 (W/E/R)                                | ✅ 移动 / 旋转 / 缩放                                       |
| 编辑器 UI（深色主题、拖拽视角）                                 | ✅ 高保真复刻，支持触摸操作                                       |
| **导出独立游戏**                                         | ✅ 一键 Build 成自包含 game.html，含开场动画与开发者署名             |
| **手机 App 打包**                                        | ✅ 配套脚本生成 Capacitor Android / iOS 工程                     |

底层用 **Three.js** 做渲染，其余引擎架构、对象模型、编辑器逻辑全部自研。整个项目**零构建步骤**，纯 ES Module，直接浏览器打开即可运行。

## 快速开始

### 方式一：单文件版（推荐，双击即用）

直接双击打开 **`MiniUnity-standalone.html`** 即可。

它是把全部 CSS、10 个 JS 模块和 Three.js 打包内联后的自包含单文件（约 1.1MB），**无需服务器、无需联网，`file://` 协议下完整可用**。适合快速体验、分发和手机本地打开。

### 方式二：源码版（便于二次开发）

源码采用 ES Module + importmap 组织，需通过 HTTP 访问（`file://` 会被 CORS 阻止）：

```bash
cd mini-unity
node server.js          # 启动本地服务器，默认 http://localhost:8080
```

然后用浏览器打开 <http://localhost:8080>。修改源码后可重新打包单文件：

```bash
esbuild js/main.js --bundle --format=iife --outfile=bundle.js \
  --alias:three=./vendor/three/three.module.js \
  --alias:three/addons/controls/OrbitControls.js=./vendor/three/controls/OrbitControls.js \
  --alias:three/addons/controls/TransformControls.js=./vendor/three/controls/TransformControls.js
```

## 操作指南

### 编辑器

- **左键拖拽** 旋转视角，**滚轮** 缩放，**右键拖拽** 平移
- 手机上：**单指** 旋转，**双指** 缩放/平移
- **单击** 场景中的物体或 Hierarchy 中的节点即可选中
- 底部四个标签（层级/场景/属性/资源）用于手机端面板切换

### 创建物体

- 菜单 `GameObject` → 3D Object / Light / Camera
- 或双击 `Project` 面板中的 Prefab
- 或点击 Hierarchy 右上角的 ＋

### 变换工具

| 快捷键 | 工具     |
| --- | ------ |
| `Q` | 选择     |
| `W` | 移动     |
| `E` | 旋转     |
| `R` | 缩放     |
| `F` | 聚焦选中物体 |

### 编辑快捷键

| 快捷键                             | 功能                     |
| ------------------------------- | ---------------------- |
| `Ctrl+Z` / `Ctrl+Y`             | 撤销 / 重做（也可点标题栏 ↶ ↷ 按钮） |
| `Ctrl+D`                        | 复制选中物体                 |
| `Delete`                        | 删除选中物体                 |
| `Ctrl+Shift+C` / `Ctrl+Shift+V` | 复制 / 粘贴组件              |

### 运行与保存

- `Ctrl+P` 播放/停止，`Ctrl+Shift+P` 暂停；**停止后场景自动还原到进入 Play 前的状态**（脚本改动不污染编辑态）
- `Ctrl+S` 保存场景到浏览器本地存储
- 菜单 `File` → Export / Import 可导出/导入 `.unityscene.json` 场景文件

## 导出游戏（Build）

这是 MiniUnity 最实用的能力——**把你编辑的场景变成一个可以发给别人玩的游戏**。

### 第一步：Build 成独立游戏 HTML

在编辑器里点击标题栏的 **🚀 Build** 按钮（或 `Ctrl+B`，菜单 `File → Build Game`），即可把当前场景导出为一个自包含的 `game.html`（约 1MB）：

- **完全独立**：场景数据 + 游戏运行时 + Three.js 全部内联，双击即可在浏览器全屏游玩，无需服务器、无需联网。
- **开场动画**：进入游戏时播放旋转立方体的引擎 Logo 动画与加载进度条。
- **开发者署名**：开场动画与游戏内 HUD 均显示 `Anonymous Zeng Gong`。
- **触控支持**：单指拖拽旋转视角、双指缩放，右下角一键全屏——手机上直接能玩。
- **脚本照常运行**：`Rotator` 等组件的 `update()` 逻辑在游戏里正常驱动。

> 只是想在手机上体验，把导出的 `game.html` 传到手机用浏览器打开即可，无需打包。

### 第二步（可选）：打包成手机 App

要生成真正的 `.apk` / `.ipa` 安装包，用配套脚本把游戏 HTML 变成 Capacitor 工程：

```bash
./scripts/build-game.sh 路径/到/game.html my-game/
cd my-game
npm install
npx cap add android      # 或 npx cap add ios
npx cap sync
npx cap open android     # 在 Android Studio / Xcode 中编译、签名
```

脚本会自动创建 Capacitor 工程、把游戏设为入口、配置好 App 名称与启动画面。

> ⚠️ 最后的 APK/IPA 编译签名需要本机安装 **Android Studio + SDK**（Android）或 **macOS + Xcode**（iOS），这一步无法在无 SDK 的环境中完成。`game.html` 本身已经是可直接运行的游戏。

### 从源码重新构建交付物

修改了引擎源码后，运行构建脚本重新生成单文件编辑器与游戏运行时：

```bash
npm i -g esbuild         # 一次安装
./scripts/rebuild.sh
```

它会重建 `MiniUnity-standalone.html` 和 `js/player/PlayerBundle.js`。

## 项目结构

```
mini-unity/
├── index.html              # 编辑器主界面（仿 Unity 深色 UI）
├── css/
│   ├── editor.css          # 布局与主题
│   └── panels.css          # 面板内部样式
├── js/
│   ├── engine/             # 自研引擎核心
│   │   ├── Math.js         # Vector3 / Color / Mathf
│   │   ├── Engine.js       # Object / Component / GameObject / 各组件
│   │   ├── Scene.js        # 场景管理 + 序列化 + 示例场景
│   │   └── Application.js  # Play 模式运行时
│   ├── editor/             # 编辑器 UI 层
│   │   ├── SceneView.js    # 渲染 / 拾取 / Gizmo / 运行循环
│   │   ├── Hierarchy.js    # 层级面板
│   │   ├── Inspector.js    # 检视面板
│   │   ├── Panels.js       # Console / Project
│   │   ├── Menus.js        # 菜单栏
│   │   ├── History.js      # 撤销/重做 + Play 状态隔离
│   │   └── GameExporter.js # 导出独立游戏 HTML
│   ├── player/             # 游戏运行时（独立于编辑器）
│   │   ├── Player.js       # 全屏运行 / 开场动画 / 署名 / 触控
│   │   └── PlayerBundle.js # 由 rebuild.sh 生成的打包字符串
│   └── main.js             # 入口：状态、命令分发、快捷键
├── scripts/
│   ├── rebuild.sh          # 重建单文件编辑器 + 运行时
│   └── build-game.sh       # 游戏 HTML → Capacitor 手机工程
├── vendor/three/           # 本地 Three.js（离线可用）
├── MiniUnity-standalone.html # 单文件编辑器（双击即用）
├── capacitor.config.json   # 编辑器 App 手机打包配置
├── server.js               # 零依赖开发服务器
├── CONTRIBUTING.md         # 贡献指南
└── LICENSE                 # MIT 开源协议
```

## 扩展指南

添加新组件只需三步：

1. 在 `js/engine/Engine.js` 中继承 `Component` 定义新类，实现 `onAdd()` / `update(dt)`；
2. 注册到 `COMPONENTS` 与 `ADDABLE_COMPONENTS`；
3. 在 `Inspector.js` 添加对应的属性绘制方法。

## 路线图

项目还在早期，以下是计划中的方向。欢迎认领其中任何一项：

- [ ] 物理系统：碰撞体、刚体、重力与射线检测
- [ ] 脚本系统：可视化节点脚本 / 内置轻量脚本语言
- [ ] Prefab 与资源导入（glTF / FBX 模型）
- [ ] 动画系统：关键帧与骨骼动画
- [ ] 多场景管理与场景切换
- [ ] 更完善的移动端触控 Gizmo 与性能剖析
- [ ] 单元测试与 CI

## 贡献

非常欢迎贡献——无论是报告 Bug、提 Issue、改进文档，还是新增组件与功能。

开始前请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)，里面说明了开发环境、代码风格与提交流程。开源社区因每一个微小的贡献而变得更好。

如果这个项目对你有帮助，欢迎点一个 ⭐ Star——这是对项目最直接的认可，也帮助更多人发现它。

## 致谢

- **Three.js** —— 强大而稳定的 WebGL 渲染基石
- **Unity** —— 组件式架构与编辑器交互的灵感来源（本项目不含其任何源码）
- **Capacitor** —— 让 Web 应用轻松走进应用商店
- 所有提出问题、尝试体验、并愿意贡献的开发者

## 许可

MIT License © 2026 MiniUnity Contributors。Three.js 遵循其 MIT 许可。
