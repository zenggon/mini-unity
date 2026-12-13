# 参与贡献 MiniUnity

感谢你愿意让 MiniUnity 变得更好！这个项目由社区共同维护，任何形式的贡献都受欢迎：报告 Bug、改进文档、修复问题、新增功能。

## 开发环境

源码版采用 ES Module + importmap，需要用本地 HTTP 服务器打开（不能直接双击 `index.html`）：

```bash
git clone <你的仓库地址>.git
cd mini-unity
node server.js          # 打开 http://localhost:8080
```

无需 `npm install` 即可运行编辑器——Three.js 已放在 `vendor/` 目录，完全离线。只有需要打包手机 App 时才安装 Capacitor 依赖。

## 代码风格

- 使用 **ES Module** 组织代码，纯浏览器原生模块，不引入构建步骤。
- 类名采用 `PascalCase`，方法/变量采用 `camelCase`，组件类放在 `js/engine/Engine.js`。
- 引擎核心（`js/engine/`）与编辑器 UI（`js/editor/`）职责分离：核心不依赖 DOM，UI 层通过事件总线 `Window_EventBus` 通信。
- 添加新组件请遵循 README 中的"扩展指南"三步：定义类 → 注册 `COMPONENTS` → 补 `Inspector` 属性面板。

## 提交流程

1. **Fork** 本仓库，从 `main` 分支创建你的特性分支。
2. 做出修改，并在浏览器中实际验证（渲染、交互、Play 模式）。
3. 提交信息简洁清晰，例如 `fix: 修复灯光 target 累积泄漏`、`feat: 添加刚体组件`。
4. Push 到你的 Fork，发起 **Pull Request**，说明改动内容与测试情况。

## 报告问题

提 Issue 时请尽量包含：

- 复现步骤（或最小示例）
- 期望行为 vs 实际行为
- 浏览器与系统环境
- 截图或控制台报错（如有）

## 打包提示

修改源码后，如需更新单文件版，请用 esbuild 重新打包（命令见 README"快速开始"），并确认 `file://` 下可正常运行后再提交。

再次感谢你的参与！每一个 PR、每一条 Issue 都是在让这个引擎变得更好。
