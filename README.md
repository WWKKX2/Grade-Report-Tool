# Grade Report Tool · 高中生个人成绩报告工具

> 单机本地运行 · 零外部依赖 · 双击 HTML 即可使用 · 数据只存在本机

一个面向新高一 / 高二 / 高三学生的成绩记录与分析小工具。支持「3+1+2」新高考选科组合，六科成绩录入、雷达图、趋势折线、单科/总分统计、院校层次参考（可自定义）。

**技术形态**：单个 `.html` 文件（约 4869 行 / 223 KB，HTML + CSS + JS 全内联）。双击即用，Chrome / Edge / Firefox 均可。无 CDN、无 `fetch`、无 ES Module、无需服务器、无需构建。

---

## ✨ 功能速览

- **六科成绩录入**（语文 / 数学 / 外语 / 首选二选一 / 再选四选二）
- **概览**：总分平均、最近完整考试总分、院校层次参考、六科平均横向条形
- **成绩**：按考试 / 按科目双视角
- **图表**：自研 Canvas 雷达图（得分率归一）+ 趋势折线（缺考自动断线，绝不补 0）
- **统计**：单科平均（含不完整考试的已录科目）、总分平均（仅完整考试）
- **立体**：3D 数据沙盘（零依赖 Canvas 2D 自研透视投影）—— 六科均分柱阵 / 总分塔阵 / 层次阶梯三场景，可拖动环绕、悬停读数、双击复位；柱色为科目数据色，塔色取院校层次，群青游标悬在阶梯上方用虚线引线对准当前定位
- **导出报告图片**：概览右上角或「设置 → 导出报告图片」一键生成 `2160 × 2920` PNG 成绩报告海报 —— 纯 Canvas 离屏排版（与图表引擎同源，不截 DOM），含品牌栏、总分平均封面、院校层次色带、六科雷达、单科平均、总分走势与免责页脚；预览弹窗可切换「浅色纸面 / 深色图纸」后下载
- **设置**：选科组合、自定义满分、院校层次区间编辑器、导出 / 导入 / 清空、导出报告图片
- **深色模式**：跟随系统 + 手动切换；换肤是从主题按钮位置晕开的软边径向「墨染」过渡（860ms，View Transitions + `@property` 半径动画；不支持的浏览器退回 580ms 全页颜色过渡）
- **作者主页**：顶部导航 GitHub 图标按钮、页脚「GitHub 主页 ↗」、设置「关于这个工具」内链，统一指向 `https://github.com/WWKKX2`（exe 内点击交给系统默认浏览器打开）
- **响应式**：桌面 / 平板 / 手机

## 📦 安装与使用

**无需安装**。

```
1. 打开 index.html（双击即可，Chrome / Edge / Firefox 均可）
2. 到「设置」把选科改成自己的组合，按本省情况调整院校层次区间
3. 到「录入」添加考试（名称、日期、感受、班排 / 年排、六科分数）
4. 到「概览 / 成绩 / 图表 / 统计 / 立体」查看分析；想分享或存档时点概览右上角「导出报告图片」，预览后可切换浅色纸面 / 深色图纸并下载 PNG 海报
```

数据存在浏览器 `localStorage`（键名 `hs-grade-report-v1`）。同一台电脑、同一个浏览器、同一个文件路径下打开，数据就还在。

> 用隐私模式打开或浏览器禁用了本地存储时，页面顶部会出现橙色警告条——此时数据只在内存里，请及时到「设置 → 导出备份 JSON」保存。

## 🪟 Windows 单文件 exe（可选）

除浏览器直开外，可直接从 [Releases](https://github.com/WWKKX2/Grade-Report-Tool/releases/latest) 下载 `GradeReport.exe`（v1.1.0，约 7.7 MB），仓库根目录也附带同一份：把 `index.html` 内嵌进 Go 静态二进制 + WebView2 独立窗口，**单个 exe 双击即用**，不依赖浏览器、可复制到桌面 / U 盘任意移动。

- **外观**：仿 macOS 窗口 —— 左上红绿黄三键（失焦变灰、悬停显示符号）、居中标题、无原生标题栏、Win11 圆角、内缩 10px 的八向缩放热区、标题栏空白处拖动 / 双击最大化；配色跟随 INK & ULTRAMARINE 深浅主题（平涂 + 发丝线底边，无毛玻璃）。窗口外壳写法沿用 WKX2's MBTI 的 `pack`（Go 子类化窗口 + 页面注入标题栏）。
- **数据**：exe 内是本地固定端口 `http://127.0.0.1:47391`（被占时顺延），WebView2 数据目录固定在 `%LOCALAPPDATA%\GradeReportTool\WebView2` —— 所以 exe 随便挪位置，成绩数据仍在。**与浏览器直开的那份数据互相独立**，两边可用「设置 → 导出 / 导入 JSON」互通。
- **外链**：页面里的作者主页链接（`data-ext-home`）在 exe 内点击时不拦截在应用窗口里跳转，而是经 `__wbWinCmd('open:…')` 交给系统默认浏览器打开（仅允许 http/https）；浏览器直开按普通新标签页打开。
- **运行时**：需要系统自带 WebView2 Runtime（Win10 1803+ / Win11 一般已自带）；单实例（重复打开会唤醒已有窗口）。
- **重新构建**：双击根目录 `build.bat`（需要 Go 1.22+；`go-winres` 可选，只在重做图标 / 版本资源时用到）。脚本会把 `index.html` 同步到 `pack\dist\`、生成资源并 `go build` 出根目录的 `GradeReport.exe`。

## 🧪 测试（可选）

仓库里附带两个开发期验证脚本，需要本机装 Node.js ≥ 14：

```bash
npm install          # 无依赖，只为拿到 scripts
npm run check        # 语法校验 + 统计内核 54 项断言 + DOM id 交叉核对 + 示例数据校验
npm run smoke        # 用轻量 DOM 桩把整个应用跑起来，走完全流程
npm test             # 两个都跑
```

测试通过情况见 [docs/DESIGN.md](docs/DESIGN.md#9-验证记录)。

## 🗂 目录结构

```
.
├── index.html              # 主程序（双击即用）
├── GradeReport.exe         # Windows 单文件版（Go + WebView2，内嵌 index.html）
├── build.bat               # 一键构建 exe（同步 index.html → pack\dist → go build）
├── pack/                   # Go 桌面外壳源码
│   ├── main.go             # 单实例 / 本地服务（固定端口）/ WebView2 选项
│   ├── titlebar.go         # 仿 macOS 窗口：子类化、圆角、最大化补偿、窗口命令
│   ├── titlebar_inject.js  # 注入页面的标题栏 DOM/CSS/JS（随主题换色）
│   ├── go.mod / go.sum
│   ├── winres/             # 图标 / 版本 / manifest 资源源文件
│   └── dist/index.html     # 构建时由根 index.html 同步（已 gitignore）
├── README.md
├── LICENSE                 # MIT
├── .gitignore
├── package.json            # 只用于挂测试脚本，无第三方依赖
├── docs/
│   ├── STATUS.md           # 项目状态快照（功能/质量/变更日志）
│   ├── DESIGN-LANGUAGE.md  # 设计语言 · 概念 · 理念（INK & ULTRAMARINE）
│   ├── DESIGN.md           # 详细设计文档（数据结构 / 模块 / 图表 / UI 规范 / 边界情况）
│   ├── REDESIGN.md         # 2026-12-31 视觉重设计方案与实施记录
│   ├── redesign-preview-*.png  # 重设计深浅两版预览
│   ├── solid-preview-*.png     # 立体数据沙盘深浅两版预览
│   └── report-preview-*.png    # 成绩报告海报深浅两版预览
├── data/
│   └── sample-data.json    # 7 次考试的示例数据（含 1 次不完整考试），可在「设置 → 导入 JSON」载入
└── test/
    ├── unit-check.js       # 语法 + 统计内核 + DOM id 交叉核对 + 示例数据校验
    └── smoke-test.js       # 轻量 DOM 桩跑全流程
```

## 🔒 隐私

- 数据不出本机，不联网、不上传、不发请求
- 使用 `localStorage`，可通过「设置 → 导出备份 JSON」导出为独立 JSON 文件
- 清空操作需二次确认，且建议先导出备份

## 📄 许可

MIT License · 详见 [LICENSE](LICENSE)

## 💬 反馈

欢迎提 issue / PR。发现样式或动画不合意、或想加功能（如班级对比、错题本、导入 Excel），欢迎来聊。
