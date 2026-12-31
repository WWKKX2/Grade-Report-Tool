// 成绩报告 · Windows 单文件外壳
//
// 形态：Go 静态二进制 + //go:embed 内嵌 index.html（pack/dist）+ WebView2 独立窗口。
// 窗口写法（单实例互斥体 / 本地静态服务 / WebView2 选项 / 仿 macOS 标题栏 / 崩溃现场）沿用
// WKX2's MBTI 的 pack 外壳，仅按本项目做了三处适配：
//
//	1. 本地服务用固定端口：localStorage 按「协议+主机+端口」分源，端口每次随机会让
//	   exe 重启后读不到上次的数据（本项目全部成绩都存在 localStorage）；
//	2. 数据目录独立为 %LOCALAPPDATA%\GradeReportTool，exe 可随意移动不丢数据；
//	3. 标题栏注入脚本换成 INK & ULTRAMARINE 配色（平涂、无毛玻璃）。
//
// 关闭语义：不主动 Terminate 杀进程。
//
//	· 用户点 X → 库内 WM_CLOSE → DestroyWindow → WM_DESTROY → 消息循环自然结束
//	· 程序内部要关窗时走 w.Dispatch(func(){ w.Destroy() })
//
// 兼容性：只用 syscall 里的 Win32 调用，不依赖 golang.org/x/sys 的版本演进。
//
// 绿色版：不写注册表、不落配置文件；仅在 %LOCALAPPDATA%\GradeReportTool\app.log 写运行日志。
package main

import (
	"embed"
	"errors"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime/debug"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
)

//go:embed all:dist
var embedded embed.FS

const (
	appTitle  = "成绩报告 · 高中个人成绩分析与院校层次参考"
	mutexName = `Local\GradeReportTool-SingleInstance`
	wantW     = 1280
	wantH     = 880
	winClass  = "webview" // go-webview2 注册的窗口类名

	// 固定本地端口：保证 localStorage 同源，exe 重启后数据还在；被占时顺延尝试 +1..+19。
	appPort = 47391

	errAlreadyExists = 183 // ERROR_ALREADY_EXISTS
	procQueryLimited = 0x1000
)

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	kernel32 = syscall.NewLazyDLL("kernel32.dll")
	dwmapi   = syscall.NewLazyDLL("dwmapi.dll")

	procCreateMutexW     = kernel32.NewProc("CreateMutexW")
	procOpenProcess      = kernel32.NewProc("OpenProcess")
	procCloseHandle      = kernel32.NewProc("CloseHandle")
	procQueryImageName   = kernel32.NewProc("QueryFullProcessImageNameW")
	procEnumWindows      = user32.NewProc("EnumWindows")
	procGetClassNameW    = user32.NewProc("GetClassNameW")
	procGetWinThreadPid  = user32.NewProc("GetWindowThreadProcessId")
	procShowWindow       = user32.NewProc("ShowWindow")
	procIsIconic         = user32.NewProc("IsIconic")
	procSetForeground    = user32.NewProc("SetForegroundWindow")
	procGetSystemMetrics = user32.NewProc("GetSystemMetrics")
	procMessageBoxW      = user32.NewProc("MessageBoxW")
	procDwmSetAttr       = dwmapi.NewProc("DwmSetWindowAttribute")
)

var (
	debugLog *os.File
	ringBuf  []string

	mutexHandle uintptr
	lastErr     error
)

var errAlreadyRunning = errors.New("已有实例在运行")

// mustSelf 返回当前 exe 路径（失败时给空串，仅供日志）。
func mustSelf() string {
	self, err := os.Executable()
	if err != nil {
		return "?"
	}
	return self
}

func logf(format string, args ...interface{}) {
	line := time.Now().Format("15:04:05.000 ") + fmt.Sprintf(format, args...)
	ringBuf = append(ringBuf, line)
	if len(ringBuf) > 200 {
		ringBuf = ringBuf[len(ringBuf)-200:]
	}
	if debugLog != nil {
		debugLog.WriteString(line + "\n")
		debugLog.Sync()
	}
}

// dumpCrash：出错时留一份可诊断的现场（exe 同级，绿色版不污染系统目录）。
func dumpCrash(kind, msg string) {
	var b strings.Builder
	b.WriteString("成绩报告 启动失败\n")
	b.WriteString(time.Now().Format("2006-01-02 15:04:05") + "  " + kind + "\n")
	b.WriteString(msg + "\n\n--- 事件 ---\n")
	for _, l := range ringBuf {
		b.WriteString(l + "\n")
	}
	if st := debug.Stack(); len(st) > 0 && kind == "PANIC" {
		b.WriteString("\n--- 调用栈 ---\n")
		b.Write(st)
	}
	self, _ := os.Executable()
	out := filepath.Join(filepath.Dir(self), "启动失败-请把此文件发给开发者.txt")
	os.WriteFile(out, []byte(b.String()), 0o644)
	fmt.Fprintln(os.Stderr, b.String())
}

func fatal(msg string) {
	logf("FATAL %s", msg)
	dumpCrash("FATAL", msg)
	p, _ := syscall.UTF16PtrFromString(msg)
	procMessageBoxW.Call(0, uintptr(unsafe.Pointer(p)), 0, 0x10) // MB_ICONERROR
	os.Exit(1)
}

// acquireSingle 用命名互斥体做单实例。返回 false 表示已有实例（已尝试把它拉到前台）。
func acquireSingle() bool {
	name, err := syscall.UTF16PtrFromString(mutexName)
	if err != nil {
		return true
	}
	r, _, e := procCreateMutexW.Call(0, 0, uintptr(unsafe.Pointer(name)))
	if r == 0 {
		logf("CreateMutexW 失败(%v)，放行启动", e)
		return true
	}
	if errno, ok := e.(syscall.Errno); ok && uintptr(errno) == errAlreadyExists {
		if hwnd := findOwnWindow(); hwnd != 0 {
			if iconic, _, _ := procIsIconic.Call(hwnd); iconic != 0 {
				procShowWindow.Call(hwnd, 9) // SW_RESTORE
			}
			procSetForeground.Call(hwnd)
		}
		return false
	}
	// 句柄故意不关：随进程退出释放，保证互斥体覆盖整个生命周期
	mutexHandle = r
	return true
}

// findOwnWindow 遍历顶层窗口，找「同类名 + 同可执行文件」的那一个。
// 不用标题匹配，是因为页面 <title> 可能被 WebView2 同步改掉。
func findOwnWindow() uintptr {
	self, err := os.Executable()
	if err != nil {
		return 0
	}
	base := strings.ToLower(filepath.Base(self))

	var found uintptr
	cb := syscall.NewCallback(func(hwnd, _ uintptr) uintptr {
		var pid uint32
		procGetWinThreadPid.Call(hwnd, uintptr(unsafe.Pointer(&pid)))
		if pid == 0 || !sameExe(pid, base) {
			return 1
		}
		var buf [64]uint16
		n, _, _ := procGetClassNameW.Call(hwnd, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
		if n > 0 && strings.EqualFold(syscall.UTF16ToString(buf[:n]), winClass) {
			found = hwnd
			return 0 // 停止枚举
		}
		return 1
	})
	procEnumWindows.Call(cb, 0)
	return found
}

func sameExe(pid uint32, base string) bool {
	h, _, _ := procOpenProcess.Call(procQueryLimited, 0, uintptr(pid))
	if h == 0 {
		return false
	}
	defer procCloseHandle.Call(h)
	buf := make([]uint16, 512)
	size := uint32(len(buf))
	r, _, _ := procQueryImageName.Call(h, 0, uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&size)))
	if r == 0 || size == 0 {
		return false
	}
	return strings.EqualFold(filepath.Base(syscall.UTF16ToString(buf[:size])), base)
}

// windowSize 按屏幕尺寸收一点，避免小屏上窗口超出工作区。
func windowSize() (uint, uint) {
	w, h := uint(wantW), uint(wantH)
	if sw, _, _ := procGetSystemMetrics.Call(0); sw > 0 {
		if lim := uint(int(sw) * 88 / 100); lim < w {
			w = lim
		}
	}
	if sh, _, _ := procGetSystemMetrics.Call(1); sh > 0 {
		if lim := uint(int(sh) * 88 / 100); lim < h {
			h = lim
		}
	}
	return w, h
}

// siteHandler：embed 的 dist 当站点根（单页 index.html，无路由）。
func siteHandler() (http.Handler, error) {
	sub, err := fs.Sub(embedded, "dist")
	if err != nil {
		return nil, err
	}
	files := http.FileServer(http.FS(sub))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/favicon.ico" {
			if _, err := fs.Stat(sub, "favicon.ico"); err != nil {
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		// 单页应用：非静态资源的路径一律回落到 index.html
		rel := strings.TrimPrefix(r.URL.Path, "/")
		if rel == "" {
			rel = "index.html"
		}
		if st, err := fs.Stat(sub, rel); err != nil || st.IsDir() {
			r2 := r.Clone(r.Context())
			r2.URL.Path = "/"
			files.ServeHTTP(w, r2)
			return
		}
		files.ServeHTTP(w, r)
	}), nil
}

// dataDir 给 WebView2 指定一个固定、纯 ASCII、可写的用户数据目录。
// 不指定时 WebView2 会在 exe 同级建 "<exe名>.exe.WebView2"，exe 放在含撇号/空格/中文
// 的目录时回调可能拿空对象，而且 localStorage 会跟着 exe 位置跑、换个目录就"丢数据"。
// 放到 %LOCALAPPDATA% 后，exe 可以随便挪，数据仍然在。
func dataDir() string {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		base = os.Getenv("APPDATA")
	}
	if base == "" {
		base = os.TempDir()
	}
	return filepath.Join(base, "GradeReportTool", "WebView2")
}

// listenLocal 优先绑固定端口（localStorage 同源持久化），被占时顺延 +1..+19。
func listenLocal() (net.Listener, error) {
	var last error
	for p := appPort; p < appPort+20; p++ {
		ln, err := net.Listen("tcp", "127.0.0.1:"+strconv.Itoa(p))
		if err == nil {
			if p != appPort {
				logf("端口 %d 被占，改用 %d（本次会话与历史数据不同源）", appPort, p)
			}
			return ln, nil
		}
		last = err
	}
	return nil, last
}

// isWebView2Failure 判断这次失败是不是"WebView2 起不来"这一类（受限目录的典型症状）。
func isWebView2Failure(e error) bool {
	if e == nil {
		return false
	}
	s := e.Error()
	return strings.Contains(s, "nil pointer") ||
		strings.Contains(s, "内存地址") ||
		strings.Contains(s, "WebView2")
}

// runApp 跑完整生命周期；返回 true 表示正常跑完消息循环。
func runApp() bool {
	defer func() {
		if r := recover(); r != nil {
			lastErr = fmt.Errorf("%v", r)
			logf("PANIC %v\n%s", r, debug.Stack())
		}
	}()

	if !acquireSingle() {
		lastErr = errAlreadyRunning
		return false
	}

	handler, err := siteHandler()
	if err != nil {
		lastErr = fmt.Errorf("内嵌资源读取失败：%v", err)
		return false
	}

	ln, err := listenLocal()
	if err != nil {
		lastErr = fmt.Errorf("本地端口监听失败：%v", err)
		return false
	}
	url := "http://" + ln.Addr().String() + "/index.html"
	go (&http.Server{Handler: handler}).Serve(ln)
	logf("serving %s", url)

	wid, hei := windowSize()
	opts := webview2.WebViewOptions{
		Debug:     false,
		AutoFocus: true,
		DataPath:  dataDir(),
		WindowOptions: webview2.WindowOptions{
			Title:  appTitle,
			Width:  wid,
			Height: hei,
			Center: true,
			IconId: 1, // exe 资源第 1 号图标（go-winres 生成）
		},
	}
	for _, a := range os.Args[1:] {
		if a == "--noicon" { // 排障用
			opts.WindowOptions.IconId = 0
		}
	}
	w := webview2.NewWithOptions(opts)
	if w == nil {
		lastErr = errors.New("WebView2 初始化失败，未拿到窗口对象")
		return false
	}
	logf("WebView2 窗口对象已创建")

	// 仿 macOS 标题栏：Go 分子类化窗口（去原生标题栏 / 最大化补偿 / 圆角 / 窗口命令），
	// 红绿灯由注入到页面里的标题栏绘制（只在 exe 宿主内生效）。
	if tb := installTitleBar(w); tb != nil {
		if err := w.Bind("__wbWinCmd", tb.command); err != nil {
			logf("绑定窗口控制失败：%v", err)
		}
	}
	w.Init(titleBarScript)

	w.Navigate(url)
	logf("navigate %s (窗口 %dx%d)", url, wid, hei)

	w.Run()
	logf("消息循环正常退出")
	return true
}

func main() {
	// 日志写到数据目录（不受限、可写），用户遇到白屏可直接把 app.log 发来。
	homeDir := filepath.Dir(dataDir())
	os.MkdirAll(homeDir, 0o755)
	if f, err := os.OpenFile(filepath.Join(homeDir, "app.log"),
		os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o644); err == nil {
		debugLog = f
	}
	logf("start exe=%s", mustSelf())
	logf("dataDir=%s", dataDir())

	for _, a := range os.Args[1:] {
		switch a {
		case "--debug":
			if f, err := os.OpenFile(filepath.Join(os.TempDir(), "grade-report.log"),
				os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o644); err == nil {
				debugLog = f
			}
			logf("debug 模式")
		}
	}
	if debugLog != nil {
		defer debugLog.Close()
	}

	// 默认原地跑：绿色单文件，放在桌面 / 文档 / U 盘都能直接双击。
	// 只有在"目录本身被系统策略限制"时才会失败，这种情况不留副本、不转投，
	// 只给一句明确指引，磁盘上始终只有这一个 exe。
	if runApp() {
		return
	}
	if errors.Is(lastErr, errAlreadyRunning) {
		return // 已有窗口，静默退出
	}

	if isWebView2Failure(lastErr) {
		msg := "这个目录受系统策略限制，程序没法在这里跑起来。\n\n" +
			"把 GradeReport.exe 复制到桌面（或文档、U 盘）等普通文件夹，在那里双击即可。"
		dumpCrash("FATAL", "所在目录受限，WebView2 无法启动")
		p, _ := syscall.UTF16PtrFromString(msg)
		procMessageBoxW.Call(0, uintptr(unsafe.Pointer(p)), 0, 0x40)
		return
	}

	msg := "界面初始化失败"
	if lastErr != nil {
		msg += "：" + lastErr.Error()
	}
	msg += "\n\n请确认系统已安装 WebView2 运行时（Win10 1803+ 一般自带）。"
	dumpCrash("FATAL", msg)
	p, _ := syscall.UTF16PtrFromString(msg)
	procMessageBoxW.Call(0, uintptr(unsafe.Pointer(p)), 0, 0x10)
	os.Exit(1)
}
