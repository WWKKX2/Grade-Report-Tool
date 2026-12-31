# 项目状态 · STATUS

> 快照日期：2026-12-31 · 维护约定：每次功能/视觉/结构变更后更新本文件。

## 1. 一句话定位

面向新高一 / 高二 / 高三学生的**单机本地成绩报告工具**：六科录入、雷达图、趋势折线、统计口径、院校层次参考。双击 HTML 即用，数据不出本机。

## 2. 当前形态

| 项 | 状态 |
|---|---|
| 主程序 | `index.html` 单文件，**4869 行 / 223 KB**（228,525 字节），HTML + CSS + JS 全内联 |
| 桌面版 | `GradeReport.exe`（约 7.7 MB，7,660,544 字节）：Go 静态二进制 + `//go:embed` 内嵌 `index.html` + WebView2 独立窗口，仿 macOS 标题栏（写法沿用 WKX2's MBTI 的 `pack`）；桌面端数据目录 `%LOCALAPPDATA%\GradeReportTool\WebView2`（固定本地端口 `127.0.0.1:47391` 保证 localStorage 同源） |
| 依赖 | 网页版 **零**（无 CDN、无 fetch、无 ES Module、无构建；`file://` 直开）；exe 需系统 WebView2 Runtime |
| 持久化 | `localStorage['hs-grade-report-v1']` + JSON 导出/导入；禁用存储时降级内存态并顶部警告 |
| 主题 | 跟随系统 + 手动三档（auto/light/dark），图表随主题实时重绘；换肤为软边径向「墨染晕开」（860ms；降级 580ms 颜色过渡） |
| 作者主页 | `https://github.com/WWKKX2`（顶部 GitHub 图标 / 页脚「GitHub 主页 ↗」/ 设置「关于这个工具」；exe 内点击交系统默认浏览器） |
| 响应式 | 桌面 / 平板（≤900px）/ 手机（≤560px） |
| 视觉 | **INK & ULTRAMARINE**（2026-12-31 重设计落地），见 [DESIGN-LANGUAGE.md](DESIGN-LANGUAGE.md) |
| 版本 | `1.1.0`（2026-12-31 发布 GitHub Release `v1.1.0`，附件 `GradeReport.exe`；package.json 与 winres 版本资源同步为 1.1.0） |

## 3. 功能清单

- **概览**：报告封面（超大总分平均 + 最近完整考试）、五张 3D 指标卡、院校层次参考（区间色带 + 分位游标）、雷达图、单科平均条形、趋势折线、最近考试速览
- **录入**：考试信息 + 六科分数 tile，实时「已录 N/6 科」与总分预览，失焦校验，Enter 跳格/保存，编辑回填
- **成绩**：按考试（折叠卡）/ 按科目（明细表 + 与平均差）双视角
- **图表**：雷达三数据源 + 平均对照开关；折线科目 chip 筛选 + 原始分/得分率切换 + 悬停全科目面板
- **统计**：单科平均（含不完整考试已录科目）、总分平均（仅完整考试）、口径说明
- **立体**（第 7 视图 · 3D 数据沙盘，零依赖 Canvas 2D 自研透视投影）：顶部四张读数卡（六科平均得分率 / 最强科目 / 最弱科目 / 总分平均·层次参考）+ 三场景切换 —— **六科均分柱阵**（柱高 = 平均得分率，柱顶读数 = 平均分 + 得分率，无数据画虚线空位）、**总分塔阵**（每考一塔，塔高 = 总分 ÷ 满分，塔色 = 院校层次色，未录满画虚线空盒）、**层次阶梯**（等升台阶，宽 = 分数区间，群青游标悬于阶梯上方、虚线引线落点 = 当前定位）；拖动环绕、悬停 / 点按读数、双击或「复位视角」回默认机位
- **导出报告图片**（§10.5，纯 Canvas 离屏海报）：概览 hero 与 设置「数据管理」两个入口 → 预览弹窗（`2160 × 2920` PNG 缩略预览 + 「浅色纸面 / 深色图纸」实时切换）→「下载 PNG」保存 `成绩报告-YYYY-MM-DD.png`。海报自上而下：品牌栏（墨色圆角方 + 纸色四角星 + 生成日期 + 本机离线声明）→ 总分平均封面（128px 大数字 + 最近完整考试 + 最高/最低）→ 选科 chips → 院校层次参考卡（层次色点 + 距下一档差额 + 层次色带 + 群青游标 + 刻度）→ 六科雷达 + 单科平均双栏卡 → 总分走势折线卡 → 免责页脚；浅 / 深两套固定色板与 CSS 变量一一对应，平涂哑光 + 发丝线，无渐变；空数据给占位空态
- **设置**：选科（改选科弹窗列影响）、自定义满分、层次区间编辑器、导出 / 导入 / 示例 / 清空、导出报告图片
- **主题切换**：跟随系统 / 浅色 / 深色三档；换肤以主题按钮为圆心，View Transitions + `@property --vt-r` 驱动径向渐变 mask 软边揭示（实心区 78% + 窄渐隐带，860ms 慢起—加速—长尾收束，半径终值按按钮到最远屏幕角实时计算）；解算结果不变（如 跟随系统[浅]→浅色）时不播放动画；不支持 View Transitions / `@property` 的浏览器退回 580ms 全页颜色过渡（`html.theme-fading`）
- **作者主页**：`https://github.com/WWKKX2` 三个入口（顶部 GitHub 图标按钮 / 页脚「GitHub 主页 ↗」/ 设置「关于这个工具」内链）；exe 宿主内点击经 `__wbWinCmd('open:…')` 交给 `pack/titlebar.go` `openExternal` 用系统默认浏览器打开（仅 http/https）

**核心数据规则**（不可破坏）：缺考 = key 不存在（≠ 0 分）；不完整考试计入单科平均、不计入总分平均；完整考试以当前选科六科为准；折线缺考断线不补 0。

## 4. 代码结构（index.html 内联脚本分节）

| 节 | 内容 |
|---|---|
| 1–5 | 常量字典 / 小工具 / 状态持久化 / **统计内核（纯函数）** / 层次映射 |
| 6 | 缓动 + 自研 Canvas 图表引擎（drawRadar / drawLines，token 作废旧动画） |
| 7 | Toast / 弹窗 / 主题（墨染晕开：View Transitions 软边径向 mask + `@property --vt-r` 半径动画；`themeResolved` 解算；降级 `html.theme-fading` 颜色过渡）/ 视图切换（方向感知） |
| 8–9 | 图表数据装配 / 视图状态与渲染 |
| 10–11 | 示例数据 / 导入导出 / 选科与区间编辑 |
| **10.5** | **成绩报告图片导出**：纯 Canvas 离屏海报 `renderReportPoster`（逻辑稿 1080×1460 × `REPORT_SCALE=2` → 2160×2920；品牌栏 / 总分平均封面 / 选科 chips / 层次色带 / 六科雷达 / 单科平均 / 总分走势 / 页脚；浅深两套 `reportPalette`）；预览弹窗 `openReportExport` + 纸面风格切换 `setReportPreviewTheme` + 下载 `downloadReportImage`（`toBlob → saveReportBlob`，降级 `toDataURL`） |
| **11.5** | **指针 FX 引擎**：3D 倾斜 + 掠射高光 + 磁性按钮 + 数字 count-up（按需 rAF，静止即停） |
| **11.6** | **立体沙盘引擎**：Canvas 2D 3D 投影（`vp` 轻透视 D=26 / 满高形体自动拟合视野 / 背面剔除 + 画家排序 / 平行光分面明暗 / 纸面投影 / 屏幕凸包拾取 `solidPick`）、三场景装配（`buildSolidSubjects` / `buildSolidExams` / `buildSolidTiers`）、读数卡 `solidStatsHtml`、拖动环绕 `initSolid`（rAF 仅过渡期运行） |
| 12–13 | 事件绑定 / boot |

> ⚠ 单测按注释标记**独立抽取第 1–5 节**执行：该段必须保持自包含，只允许改颜色常量，不得引入外部依赖。
>
> 桌面外壳单独位于 `pack/`（不参与网页端测试）：`main.go`（单实例互斥体 / 固定端口本地静态服务 / WebView2 选项 / 崩溃落盘）、`titlebar.go`（子类化窗口：去原生标题栏、WM_GETMINMAXINFO 工作区最大化、Win11 圆角、`__wbWinCmd` 窗口命令，以及 `open:<url>` 外链经 `openExternal` 交系统默认浏览器）、`titlebar_inject.js`（注入标题栏 DOM/CSS/JS，取页面 CSS 变量随深浅主题换色，平涂 + 发丝线底边，隐藏根滚动条，`.topbar` 同步下移 38px）、`winres/`（图标 256 PNG + 版本信息 + manifest）。

## 5. 质量状态（2026-12-31 实测）

- `node test/unit-check.js`：**54 项全部通过 ✅**（语法 / 统计内核 / 层次边界 / DOM id 交叉核对（64 个引用 id）/ 示例数据）
- `node test/smoke-test.js`：**全流程全部通过 ✅**（DOM 桩跑通录入/编辑/删除/选科/导入/导出/主题/清空；含 **[3b] 立体视图**（20 项断言 + 4 次场景渲染）与 **[3c] 报告海报导出**（记录型 2D 上下文：2160×2920、封面平均值/最近完整、层次+差额、六科、雷达/单科/走势标题、页脚免责、深浅两版；`openReportExport` 弹窗 + 纸面切换 + 缺 `toBlob` 回退下载不抛错；清空后空数据海报占位空态不抛错）；另断言作者主页链接 `https://github.com/WWKKX2` 在 HTML 中出现 ≥3 处且含 `data-ext-home`、`themeResolved()` 映射、无 View Transitions 时 `cycleTheme()` 挂上 `theme-fading` 并立即应用深色主题）
- 真实浏览器（Playwright Chromium 无头 CDP，Playwright 自带 1260 构建）实测：立体三场景深浅双主题 + 悬停读数（柱/塔/台阶/游标 tip 文本逐项核对）+ 拖动环绕 + 复位 + 场景切换 + `390×844` 移动端；报告海报经真实 UI 流程导出（示例数据 2160×2920 深浅两版、空数据占位版、设置入口、深色主题默认「深色图纸」、`390×844` 移动端弹窗完整可见、下载 `成绩报告-2026-12-31.png` 637,500 字节）；主题切换逐帧录屏（9–13 帧：解算相同不播放、浅→深软边径向晕开 0.86s 收束）+ 禁用 VT 降级路径（`theme-fading`、0.58s 颜色过渡、640ms 后移除）+ 作者主页 3 处链接 / 页脚排版 / 移动端顶栏 / exe 宿主外链拦截（`defaultPrevented` + `open:https://github.com/WWKKX2`），运行期 `ERRORS: none`
- 预览图：`docs/redesign-preview-light.png` / `docs/redesign-preview-dark.png`（重设计）；`docs/solid-preview-light.png` / `docs/solid-preview-dark.png`（立体沙盘）；`docs/report-preview-light.png` / `docs/report-preview-dark.png`（报告海报实际输出）
- **桌面版构建**：`build.bat` 全流程通过（同步 `pack\dist\index.html` → go-winres 生成图标/版本/manifest 资源 → `go build -trimpath -ldflags "-H=windowsgui -s -w"`），产物 `GradeReport.exe` 7,660,544 字节（`pack\dist\index.html` 与根 `index.html` 哈希一致；`pack/titlebar.go` 新增 `open:<url>` 外链分支通过编译）
- **桌面版实测**：① 真实交互桌面从副本启动，`%LOCALAPPDATA%\GradeReportTool\app.log` 记录 WebView2 窗口创建 → 标题栏已安装（仿 macOS，圆角=SetWindowRgn）→ 导航 `http://127.0.0.1:47391/index.html` → 标题栏 sync active=true / 失焦 active=false ✔；② 注入脚本在 Chromium 中按 document-start 注入核对：标题栏 38px、平涂底色取 `--bg`（浅 `rgb(243,241,234)` / 深 `rgb(10,10,13)`）、`backdrop-filter: none`、发丝线底边、body 顶部让位 38px、`.topbar` sticky top 38px、根滚动条宽 0、标题居中误差 0px、失焦圆点变灰、零报错 ✔

## 6. 文件清单

```
.
├── index.html                  # 主程序（双击即用）
├── GradeReport.exe             # Windows 单文件桌面版（Go + WebView2）
├── build.bat                   # 一键构建 exe
├── pack/                       # Go 桌面外壳
│   ├── main.go / titlebar.go / titlebar_inject.js / go.mod / go.sum
│   ├── winres/                 # winres.json / manifest.xml / icon-256.png / 生成的 rsrc_*.syso
│   └── dist/index.html         # 构建时同步（gitignore）
├── README.md
├── LICENSE                     # MIT
├── package.json                # 仅挂测试脚本，无第三方依赖
├── data/sample-data.json       # 7 次考试示例（含 1 次不完整）
├── docs/
│   ├── STATUS.md               # 本文件 · 项目状态
│   ├── DESIGN-LANGUAGE.md      # 设计语言 · 概念 · 理念
│   ├── DESIGN.md               # 技术设计文档（数据/模块/图表/边界/验证）
│   ├── REDESIGN.md             # 2026-12-31 视觉重设计方案与实施记录
│   ├── redesign-preview-*.png  # 重设计深浅两版预览
│   ├── solid-preview-*.png     # 立体沙盘深浅两版预览
│   └── report-preview-*.png    # 报告海报深浅两版实际输出
└── test/
    ├── unit-check.js
    └── smoke-test.js
```

## 7. Git 状态

- 本地 `main` 与 `origin/main` 已同步、工作区干净；`index.html` 已纳入版本管理。
- 最新提交汇总：INK & ULTRAMARINE 视觉重设计、立体 · 数据沙盘（第 7 视图）、成绩报告图片导出、主题切换「墨染晕开」与作者主页链接、Windows 单文件 exe（`pack/` + `build.bat` + `GradeReport.exe`），以及 `STATUS.md` / `DESIGN-LANGUAGE.md` / `REDESIGN.md` 与预览图。
- `.gitignore` 覆盖：`pack/dist/`（构建时由根 `index.html` 同步）、`pack/winres/rsrc_*.syso`（go-winres 生成物，已提交的 `pack/rsrc_windows_amd64.syso` 为无 go-winres 时的回退资源）、exe 同级「启动失败-*.txt」、成绩备份 JSON、日志与编辑器噪声。
- `.gitattributes`：文本统一 `text=auto`，`*.bat` 固定 CRLF，`*.png` / `*.exe` / `*.syso` 标记 binary。

## 8. 已知边界

- 主题切换「墨染晕开」依赖 View Transitions + CSS `@property`（Chrome / Edge 等 Chromium 内核，exe 的 WebView2 同源支持）；Firefox 等不支持时退回 580ms 全页颜色过渡（`html.theme-fading`），不再瞬间硬切；`prefers-reduced-motion` 下直接切换无动画；解算结果不变的切换（如 跟随系统[浅]→浅色）不播放动画。
- 作者主页链接在 exe 内点击经 `__wbWinCmd('open:…')` → `pack/titlebar.go` `openExternal`（仅 http/https，`rundll32 url.dll,FileProtocolHandler`）交系统默认浏览器打开；已在 Chromium 中模拟 `data-mac="1"` + `__wbWinCmd` 验证拦截命令，未在真实桌面会话人工点击验收。
- 3D 倾斜 / 磁性按钮仅 `(pointer:fine)` 且非 `prefers-reduced-motion` 启用；触屏与键盘路径零影响。
- 立体沙盘为 Canvas 2D 自研轻透视投影（D=26），非 WebGL；环绕只改视角不改数据，`prefers-reduced-motion` 下复位瞬切；悬停拾取为屏幕凸包由近及远，拖动期间抑制读数。
- localStorage 绑定「同机 + 同浏览器 + 同文件路径」；隐私模式降级内存态。
- 桌面版 exe：数据在 `%LOCALAPPDATA%\GradeReportTool\WebView2`，与浏览器直开那份 localStorage 互相独立（用导出 / 导入 JSON 互通）；本地端口固定 `47391`，被占时顺延（本次会话不与历史数据同源）；exe 需在交互式桌面会话中启动（从无桌面会话 / 服务里启动 WebView2 初始化会失败，程序会在 exe 同级落盘「启动失败-请把此文件发给开发者.txt」并弹窗）；`build.bat` 为 UTF-8 + CRLF 编码。
- 报告图片导出为纯 Canvas 离屏排版（不截 DOM），固定输出 2x PNG `2160 × 2920`（单张约 0.6 MB）；无数据时导出占位空态海报；若浏览器缺 `toBlob` 或下载被拦则退回 `toDataURL` 并 toast 提示可右键预览图另存；exe 内 WebView2 的下载路径未做真机人工验收（同源 Chromium 已实测下载成功）。
- 院校层次参考为总分区间机械映射，**不能作为志愿填报依据**（界面常驻声明）。

## 9. 变更日志

| 日期 | 变更 |
|---|---|
| 2026-12-31 | **v1.1.0 发布**：版本号 1.0.0 → 1.1.0（package.json / winres 资源 / exe 版本信息同步），`build.bat` 重建 `GradeReport.exe`（7,660,544 字节），打 tag `v1.1.0` 并把 exe 作为 GitHub Release 附件发布 |
| 2026-12-31 | **主题切换动效重做 + 作者主页链接**：① 换肤从 0.55s 硬边 `clip-path circle` + `--ease-soft` 改为「墨染晕开」——`@property --vt-r` 驱动径向渐变 `mask-image` 软边揭示（实心区 78% + 窄渐隐带，无大面积灰雾），0.86s `cubic-bezier(.42,.03,.22,1)` 慢起—加速—长尾收束，半径终值按按钮到最远屏幕角动态计算；解算结果不变不播放；不支持 VT/`@property` 时退回 580ms 全页颜色过渡；② 新增 `https://github.com/WWKKX2` 三处入口（顶栏 GitHub 图标 `.gh-btn` / 页脚 `.site-foot` / 设置关于 `.about-link`），exe 宿主内点击经 `__wbWinCmd('open:…')` → Go `openExternal` 用系统默认浏览器打开；smoke 新增链接存在、`themeResolved()`、降级 `theme-fading` 断言；无头 Chromium 逐帧录屏 + 降级路径 + 移动端 + exe 外链拦截模拟全部通过；`build.bat` 重建 `GradeReport.exe` 7,660,544 字节；文档同步 |
| 2026-12-31 | **新增「成绩报告图片导出」**：§10.5 纯 Canvas 离屏海报（逻辑稿 1080×1460 ×2 → 2160×2920 PNG；品牌栏 / 总分平均封面 / 选科 chips / 层次色带 + 群青游标 / 六科雷达 / 单科平均 / 总分走势 / 页脚；浅色纸面 `#F3F1EA` 与深色图纸 `#0A0A0D` 两套色板，平涂 + 发丝线）；入口在概览 hero 与设置「数据管理」，预览弹窗可切纸面风格并下载 `成绩报告-YYYY-MM-DD.png`；空数据占位空态；smoke 新增 [3c] 报告海报（17 项断言/步骤 + 空数据）；无头 Chromium 实测深浅海报、设置入口、深色主题默认、`390×844` 移动端弹窗与 PNG 下载均通过；预览图 `docs/report-preview-*.png`；`build.bat` 重建 `GradeReport.exe` 7,565,312 字节；文档同步 |
| 2026-12-31 | **Windows 单文件 exe 打包**：新增 `pack/` Go 桌面外壳（窗口写法沿用 WKX2's MBTI：单实例互斥体、WebView2 独立窗口、仿 macOS 标题栏子类化 + 注入红绿灯/居中标题/边缘缩放）与 `build.bat` 一键构建，产物 `GradeReport.exe`（约 7.5 MB）；适配点：固定本地端口 `127.0.0.1:47391` 保 localStorage 同源、数据目录 `%LOCALAPPDATA%\GradeReportTool`、标题栏平涂 + 发丝线并随页面深浅主题换色；`app.log` 实测窗口 / 标题栏 / 导航 / 激活同步正常，Chromium 注入核对样式零报错；文档同步 |
| 2026-12-31 | **指针 3D 倾斜灵敏度微调**：全站 `.tilt` 卡片倾角 ±8°/±7° → ±10°/±9°（Y/X），跟随插值 0.16 → 0.20；文档同步（DESIGN.md §4.3、REDESIGN.md、DESIGN-LANGUAGE.md） |
| 2026-12-31 | **新增「立体 · 数据沙盘」视图（第 7 视图）**：§11.6 零依赖 Canvas 2D 3D 投影引擎（六科柱阵 / 总分塔阵 / 层次阶梯三场景、拖动环绕、悬停读数、群青游标 + 虚线引线、纸面投影、错峰生长）；顶部四张读数卡；smoke 测试新增 [3b] 立体视图（20 项断言 + 4 次场景渲染）与空数据降级检查；无头 Chromium 截图核对深浅主题与移动端；预览图 `docs/solid-preview-*.png`；文档同步 |
| 2026-12-31 | **视觉重设计 P1–P5 全量落地**：INK & ULTRAMARINE 皮肤、报告封面首屏、FX 指针引擎、方向转场、grid-rows 折叠、主题圆形扩散、图表换肤、SVG 图标；全部测试通过；文档同步（DESIGN.md §4 重写、REDESIGN.md 新建） |
| 初始 | v1.0.0：六视图 + 自研图表 + 统计内核 + 54 项单测 + 冒烟测试 |

## 10. 候选方向（未承诺）

班级对比、错题本、Excel 导入（README 反馈区提及）；更多权威统计口径；重设计成果提交入库。