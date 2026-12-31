// 成绩报告 · 仿 macOS 标题栏（路线 A：Go 管窗口行为，网页层画红绿灯）
// 窗口子类化 / 最大化补偿 / 圆角 / 窗口命令实现沿用 WKX2's MBTI 的 pack/titlebar.go。
//
// 做什么：
//  1. 子类化 go-webview2 创建的顶层窗口过程：
//     - WM_NCCALCSIZE 返回 0：去掉原生标题栏与非客户区，WebView2 铺满整窗
//     - WM_GETMINMAXINFO：把最大化矩形定为当前显示器的工作区，避免无边框窗口最大化盖住任务栏
//     - WM_ACTIVATE / WM_SIZE：通知页面（红绿灯失焦变灰、最大化状态）
//     - Win11 圆角（DWMWA_WINDOW_CORNER_PREFERENCE）；Win10 上调用失败无害
//  2. 通过 w.Bind("__wbWinCmd") 接收页面标题栏的窗口操作：
//     - close → w.Destroy()（走 D4 的 WM_CLOSE→DestroyWindow 自然退出）
//     - min / max → ShowWindow
//     - drag → ReleaseCapture + SendMessage(WM_NCLBUTTONDOWN, HTCAPTION)（系统原生移动循环，保留 Aero Snap / 系统动画）
//     - resize:* → 同上，wParam 为对应 HT* 边缘码（系统原生缩放循环）
//     - open:<url> → 用系统默认浏览器打开外链（仅 http/https；页面里的 GitHub 主页链接走这里）
//  3. 通过 w.Init(titleBarScript) 在页面 document 创建时注入标题栏 DOM/CSS/JS，
//     只在 WebView2 宿主内生效，浏览器版 / GitHub Pages / 导出的离线报告不受影响。
//
// 为什么拖动/缩放走页面 JS → Go 而不是父窗口 WM_NCHITTEST：
//
//	WebView2 的子窗口铺满整个客户区，鼠标命中的是子窗口，父窗口收不到 WM_NCHITTEST。
//	页面 JS 捕获后发命令回 Go，用系统原生 NC 消息进入移动/缩放循环，手感与原生标题栏一致。
package main

import (
	_ "embed"
	"os/exec"
	"runtime/debug"
	"strings"
	"syscall"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
)

//go:embed titlebar_inject.js
var titleBarScript string

const (
	wmSize          = 0x0005
	wmActivate      = 0x0006
	wmGetMinMaxInfo = 0x0024
	wmNCDestroy     = 0x0082
	wmNCCalcSize    = 0x0083
	wmNCLButtonDown = 0x00A1

	htCaption = 2

	htLeft        = 10
	htRight       = 11
	htTop         = 12
	htTopLeft     = 13
	htTopRight    = 14
	htBottom      = 15
	htBottomLeft  = 16
	htBottomRight = 17

	swMaximize = 3
	swMinimize = 6
	swRestore  = 9

	// GWLP_WNDPROC = -4（LONG_PTR 位模式）
	gwlpWndProc = ^uintptr(3)

	// DWMWA_WINDOW_CORNER_PREFERENCE（Win11 22000+）
	dwmwaWindowCornerPreference = 33
	dwmwcpRound                 = 2
	// 仿 macOS 窗口圆角：逻辑 10px（按窗口 DPI 缩放；macOS 11+ 窗口圆角约 10pt）
	tbCornerRadiusDip = 10

	wmDpiChanged = 0x02E0
)

var (
	procSetWindowLongPtrW = user32.NewProc("SetWindowLongPtrW")
	procCallWindowProcW   = user32.NewProc("CallWindowProcW")
	procMonitorFromWindow = user32.NewProc("MonitorFromWindow")
	procGetMonitorInfoW   = user32.NewProc("GetMonitorInfoW")
	procReleaseCapture    = user32.NewProc("ReleaseCapture")
	procSendMessageW      = user32.NewProc("SendMessageW")
	procGetCursorPos      = user32.NewProc("GetCursorPos")
	procIsZoomed          = user32.NewProc("IsZoomed")
	procGetForegroundWin  = user32.NewProc("GetForegroundWindow")
	procGetAncestor       = user32.NewProc("GetAncestor")
	procSetWindowPos      = user32.NewProc("SetWindowPos")

	gaRoot = uintptr(2) // GetAncestor(GA_ROOT)：取父链最顶层的根窗口

	// 圆角（Win10 回退路径：SetWindowRgn + CreateRoundRectRgn）与系统版本判定
	procGetWindowRect    = user32.NewProc("GetWindowRect")
	procSetWindowRgn     = user32.NewProc("SetWindowRgn")
	procGetDpiForWindow  = user32.NewProc("GetDpiForWindow")
	procCreateRoundRect  = tbGdi32.NewProc("CreateRoundRectRgn")
	procDeleteObject     = tbGdi32.NewProc("DeleteObject")
	procRtlGetVersion    = tbNtdll.NewProc("RtlGetVersion")
	win11CornerAvailable bool

	tbWndProcCallback = syscall.NewCallback(titleBarWndProc)
)

var (
	tbGdi32 = syscall.NewLazyDLL("gdi32.dll")
	tbNtdll = syscall.NewLazyDLL("ntdll.dll")
)

// RTL_OSVERSIONINFOW（276 字节：dwOSVersionInfoSize 4 + 4×DWORD + szCSDVersion 128×WCHAR）
type osVersionInfoW struct {
	Size       uint32
	Major      uint32
	Minor      uint32
	Build      uint32
	PlatformID uint32
	CSDVersion [128]uint16
}

type winPoint struct{ X, Y int32 }

type winRect struct{ Left, Top, Right, Bottom int32 }

// MONITORINFO（64 位布局：cbSize 4 + rcMonitor 16 + rcWork 16 + dwFlags 4 = 40）
type monitorInfoW struct {
	CbSize    uint32
	RcMonitor winRect
	RcWork    winRect
	DwFlags   uint32
}

// NCCALCSIZE_PARAMS：rgrc[3] + lppos。wp!=0 时 rgrc[0] 既是传入的窗口矩形，也是返回给系统的客户区矩形。
type ncCalcSizeParams struct {
	Rgrc  [3]winRect
	LpPos uintptr
}

type minMaxInfoW struct {
	Reserved     winPoint
	MaxSize      winPoint
	MaxPosition  winPoint
	MinTrackSize winPoint
	MaxTrackSize winPoint
}

type titleBar struct {
	w      webview2.WebView
	hwnd   uintptr
	active bool
	zoomed bool

	roundByRegion bool // true = 旧系统（Win10 19044 实测等），圆角靠 SetWindowRgn 区域裁剪
	regionOn      bool // 当前窗口是否已设置圆角区域
}

var (
	curTitleBar *titleBar
	origWndProc uintptr
)

// installTitleBar 在 NewWithOptions 之后、w.Run() 之前调用（UI 线程）。
func installTitleBar(w webview2.WebView) *titleBar {
	hwnd := uintptr(w.Window())
	if hwnd == 0 {
		return nil
	}
	t := &titleBar{w: w, hwnd: hwnd, active: true}
	if z, _, _ := procIsZoomed.Call(hwnd); z != 0 {
		t.zoomed = true
	}
	if fg, _, _ := procGetForegroundWin.Call(); fg != 0 && fg != hwnd {
		t.active = false
	}

	// 仿 macOS 窗口圆角：
	//   Win11 (build >= 22000)：交给 DWM 的 DWMWA_WINDOW_CORNER_PREFERENCE，自带抗锯齿，最大化/贴靠由系统处理；
	//   Win10 等旧系统：DWM 不支持该属性（19044 实测调用无效），退回 SetWindowRgn + CreateRoundRectRgn
	//   给窗口本身裁出圆角矩形区域（WebView2 子窗口随父窗口区域一起被裁）。边缘无抗锯齿，但形状是真圆角。
	win11CornerAvailable = isWin11OrLater()
	cornerMode := "DWM"
	if win11CornerAvailable {
		if procDwmSetAttr.Find() == nil {
			var pref int32 = dwmwcpRound
			procDwmSetAttr.Call(hwnd, dwmwaWindowCornerPreference, uintptr(unsafe.Pointer(&pref)), 4)
		}
	} else {
		t.roundByRegion = true
		cornerMode = "SetWindowRgn"
	}

	orig, _, err := procSetWindowLongPtrW.Call(hwnd, gwlpWndProc, tbWndProcCallback)
	if orig == 0 {
		logf("标题栏子类化失败：%v", err)
		return nil
	}
	origWndProc = orig
	curTitleBar = t

	// 已经创建好的窗口不会自己重算非客户区：发一次 SWP_FRAMECHANGED 触发 WM_NCCALCSIZE，
	// 让客户区立刻扩成整窗（否则原生标题栏与边框还在）。
	const swpNoSize, swpNoMove, swpNoZOrder, swpNoActivate, swpFrameChanged = 0x0001, 0x0002, 0x0004, 0x0010, 0x0020
	procSetWindowPos.Call(hwnd, 0, 0, 0, 0, 0,
		swpNoSize|swpNoMove|swpNoZOrder|swpNoActivate|swpFrameChanged)

	t.applyCorners()

	logf("标题栏已安装（仿 macOS，hwnd=%#x，圆角=%s）", hwnd, cornerMode)
	return t
}

func titleBarWndProc(hwnd, msg, wp, lp uintptr) (ret uintptr) {
	defer func() {
		if r := recover(); r != nil {
			logf("标题栏窗口过程 panic：%v\n%s", r, debug.Stack())
		}
	}()
	t := curTitleBar
	switch msg {
	case wmNCCalcSize:
		// 去掉原生标题栏与非客户区：普通状态下客户区 = 整个窗口。
		// 最大化时系统给的窗口矩形比工作区四周各外扩一圈不可见边框（实测 8px），
		// 若不收回，客户区会盖住任务栏 8px；这里把客户区夹回显示器工作区。
		if wp != 0 {
			if lp != 0 {
				if z, _, _ := procIsZoomed.Call(hwnd); z != 0 {
					if mon, ok, _ := procMonitorFromWindow.Call(hwnd, 2); mon != 0 && ok != 0 {
						var mi monitorInfoW
						mi.CbSize = uint32(unsafe.Sizeof(mi))
						if r, _, _ := procGetMonitorInfoW.Call(mon, uintptr(unsafe.Pointer(&mi))); r != 0 {
							(*ncCalcSizeParams)(lpPtr(lp)).Rgrc[0] = mi.RcWork
						}
					}
				}
			}
			return 0
		}
	case wmGetMinMaxInfo:
		if lp != 0 {
			applyWorkAreaMax(hwnd, lp)
		}
	case wmActivate:
		if t != nil {
			active := wp&0xffff != 0
			if active != t.active {
				t.active = active
				logf("标题栏 WM_ACTIVATE → active=%v", active)
				t.evalBool("__macSetActive", active)
			}
		}
	case wmSize:
		if t != nil {
			z, _, _ := procIsZoomed.Call(hwnd)
			zoomed := z != 0
			if zoomed != t.zoomed {
				t.zoomed = zoomed
				t.evalBool("__macSetZoomed", zoomed)
			}
			t.applyCorners()
		}
	case wmDpiChanged:
		if t != nil {
			t.applyCorners()
		}
	case wmNCDestroy:
		if origWndProc != 0 {
			procSetWindowLongPtrW.Call(hwnd, gwlpWndProc, origWndProc)
			origWndProc = 0
		}
	}
	if origWndProc == 0 {
		return 0
	}
	r, _, _ := procCallWindowProcW.Call(origWndProc, hwnd, msg, wp, lp)
	return r
}

// lpPtr 把窗口过程收到的 LPARAM（本身是有效指针的位模式）还原为 unsafe.Pointer。
// 经 uintptr 变量直接转换会被 go vet 的 unsafeptr 检查误报，这里按位重解释。
func lpPtr(lp uintptr) unsafe.Pointer {
	return *(*unsafe.Pointer)(unsafe.Pointer(&lp))
}

// applyWorkAreaMax 把最大化后的窗口矩形定为显示器工作区（不盖任务栏、多显示器按所在屏计算）。
func applyWorkAreaMax(hwnd, lp uintptr) {
	mmi := (*minMaxInfoW)(lpPtr(lp))
	mon, _, _ := procMonitorFromWindow.Call(hwnd, 2) // MONITOR_DEFAULTTONEAREST
	if mon == 0 {
		return
	}
	var mi monitorInfoW
	mi.CbSize = uint32(unsafe.Sizeof(mi))
	r, _, _ := procGetMonitorInfoW.Call(mon, uintptr(unsafe.Pointer(&mi)))
	if r == 0 {
		return
	}
	mmi.MaxPosition.X = mi.RcWork.Left - mi.RcMonitor.Left
	mmi.MaxPosition.Y = mi.RcWork.Top - mi.RcMonitor.Top
	mmi.MaxSize.X = mi.RcWork.Right - mi.RcWork.Left
	mmi.MaxSize.Y = mi.RcWork.Bottom - mi.RcWork.Top
}

// evalBool 调页面里的布尔状态函数（不存在时静默跳过）。
func (t *titleBar) evalBool(fn string, v bool) {
	s := "false"
	if v {
		s = "true"
	}
	script := "try{window." + fn + "&&window." + fn + "(" + s + ")}catch(e){}"
	t.w.Dispatch(func() { t.w.Eval(script) })
}

// activeNow 用系统真值判定本窗口当前是否处于激活态：
// 焦点落在 WebView2 子窗口上时 GetForegroundWindow 可能返回的是子窗口，先取根窗口再与宿主窗口比较。
func (t *titleBar) activeNow() bool {
	fg, _, _ := procGetForegroundWin.Call()
	if fg == 0 {
		return false
	}
	if fg == t.hwnd {
		return true
	}
	root, _, _ := procGetAncestor.Call(fg, gaRoot)
	return root == t.hwnd
}

// syncState 把窗口的系统真值（是否激活 / 是否最大化）重新推给页面。
// 页面每次（重新）加载都会发 sync：站内翻页不会触发新的 WM_ACTIVATE，只能由页面主动要一次；
// 激活状态只认系统（WM_ACTIVATE / GetForegroundWindow），不认页面 window 的 focus/blur。
func (t *titleBar) syncState() {
	if t == nil || t.hwnd == 0 {
		return
	}
	t.active = t.activeNow()
	fg, _, _ := procGetForegroundWin.Call()
	logf("标题栏 sync → active=%v（前台=%#x 宿主=%#x）", t.active, fg, t.hwnd)
	t.evalBool("__macSetActive", t.active)
	if z, _, _ := procIsZoomed.Call(t.hwnd); z != 0 {
		t.zoomed = true
	} else {
		t.zoomed = false
	}
	t.evalBool("__macSetZoomed", t.zoomed)
}

// command 由页面 JS 经 w.Bind("__wbWinCmd") 调用（不在 UI 线程，统一 Dispatch 回 UI 线程）。
func (t *titleBar) command(cmd string) {
	t.w.Dispatch(func() {
		// open:<url>：页面里的外链（如作者 GitHub 主页）交给系统默认浏览器打开
		if strings.HasPrefix(cmd, "open:") {
			openExternal(strings.TrimPrefix(cmd, "open:"))
			return
		}
		switch cmd {
		case "close":
			t.w.Destroy()
		case "min":
			procShowWindow.Call(t.hwnd, swMinimize)
		case "max":
			if z, _, _ := procIsZoomed.Call(t.hwnd); z != 0 {
				procShowWindow.Call(t.hwnd, swRestore)
			} else {
				procShowWindow.Call(t.hwnd, swMaximize)
			}
		case "drag":
			t.systemLoop(htCaption)
		case "resize:left":
			t.systemLoop(htLeft)
		case "resize:right":
			t.systemLoop(htRight)
		case "resize:top":
			t.systemLoop(htTop)
		case "resize:bottom":
			t.systemLoop(htBottom)
		case "resize:top-left":
			t.systemLoop(htTopLeft)
		case "resize:top-right":
			t.systemLoop(htTopRight)
		case "resize:bottom-left":
			t.systemLoop(htBottomLeft)
		case "resize:bottom-right":
			t.systemLoop(htBottomRight)
		case "sync":
			// 页面挂载 / 获得焦点 / 失焦时主动来要一次系统真值（翻页不触发 WM_ACTIVATE）
			t.syncState()
		}
	})
}

// openExternal 用系统默认浏览器打开外部链接（仅允许 http/https，避免被拼出非常规协议）。
func openExternal(u string) {
	u = strings.TrimSpace(u)
	lower := strings.ToLower(u)
	if !strings.HasPrefix(lower, "https://") && !strings.HasPrefix(lower, "http://") {
		logf("忽略非常规协议的外链：%s", u)
		return
	}
	// rundll32 url.dll,FileProtocolHandler 等价于 ShellExecute，且不会闪控制台窗口
	if err := exec.Command("rundll32", "url.dll,FileProtocolHandler", u).Start(); err != nil {
		logf("打开外链失败：%v", err)
		return
	}
	logf("open external: %s", u)
}

// systemLoop 把当前光标位置 + 命中码交给系统，进入原生的窗口移动/缩放消息循环。
func (t *titleBar) systemLoop(ht uintptr) {
	if ht != htCaption {
		if z, _, _ := procIsZoomed.Call(t.hwnd); z != 0 {
			return // 最大化时不允许边缘缩放
		}
	}
	var pt winPoint
	procGetCursorPos.Call(uintptr(unsafe.Pointer(&pt)))
	lp := uintptr(uint16(pt.X)) | uintptr(uint16(pt.Y))<<16
	procReleaseCapture.Call()
	procSendMessageW.Call(t.hwnd, wmNCLButtonDown, ht, lp)
}

// isWin11OrLater 用 ntdll!RtlGetVersion 取真实系统版本（不受 manifest 兼容性声明影响），build >= 22000 即 Win11。
func isWin11OrLater() bool {
	if procRtlGetVersion.Find() != nil {
		return false
	}
	var vi osVersionInfoW
	vi.Size = uint32(unsafe.Sizeof(vi))
	if r, _, _ := procRtlGetVersion.Call(uintptr(unsafe.Pointer(&vi))); r != 0 {
		return false
	}
	return vi.Build >= 22000
}

// applyCorners 维护窗口圆角（仅 Win10 等不支持 DWM 圆角的系统上有动作）：
//   - 普通态：按窗口当前尺寸与 DPI 重建圆角矩形区域（半径 = 10 DIP，随尺寸变化同步）
//   - 最大化：清掉区域，让客户区完整铺满工作区（圆角在最大化时消失，与 macOS 一致）
//   - 最小化：保持现状，避免拿 -32000 的图标坐标去建区域
func (t *titleBar) applyCorners() {
	if t == nil || !t.roundByRegion || t.hwnd == 0 {
		return
	}
	if ic, _, _ := procIsIconic.Call(t.hwnd); ic != 0 {
		return
	}
	if z, _, _ := procIsZoomed.Call(t.hwnd); z != 0 {
		if t.regionOn {
			procSetWindowRgn.Call(t.hwnd, 0, 1) // NULL 区域 = 还原为整窗
			t.regionOn = false
		}
		return
	}
	var rc winRect
	if r, _, _ := procGetWindowRect.Call(t.hwnd, uintptr(unsafe.Pointer(&rc))); r == 0 {
		return
	}
	w, h := rc.Right-rc.Left, rc.Bottom-rc.Top
	if w <= 0 || h <= 0 {
		return
	}
	dpi := uintptr(96)
	if procGetDpiForWindow.Find() == nil {
		if d, _, _ := procGetDpiForWindow.Call(t.hwnd); d >= 96 {
			dpi = d
		}
	}
	r := int32((uintptr(tbCornerRadiusDip)*dpi + 48) / 96)
	if r < 4 {
		r = 4
	}
	// CreateRoundRectRgn 的椭圆宽高是直径（2r）；右 / 下边界不在区域内，故 +1
	rgn, _, _ := procCreateRoundRect.Call(0, 0, uintptr(w+1), uintptr(h+1), uintptr(r*2), uintptr(r*2))
	if rgn == 0 {
		return
	}
	if ok, _, _ := procSetWindowRgn.Call(t.hwnd, rgn, 1); ok == 0 {
		procDeleteObject.Call(rgn) // 失败时区域所有权仍归调用方；成功后归系统，不能再删
		return
	}
	t.regionOn = true
}
