@echo off
rem ============================================================
rem  成绩报告 一键构建：index.html -> 内嵌 -> 单文件 exe
rem  用法：双击本文件，或在任意目录执行 build.bat
rem  产物：GradeReport.exe（项目根，唯一一份）
rem  依赖：Go 1.22+；go-winres 可选（只在重做图标 / 版本 / manifest 时需要）
rem  窗口外壳写法沿用 WKX2's MBTI 的 pack（WebView2 + 仿 macOS 标题栏）
rem ============================================================
setlocal enabledelayedexpansion
chcp 65001 >nul
cd /d "%~dp0"

rem ---- Go：优先本机便携版，其次 PATH ----
set "GOEXE="
if exist "D:\Dev\Go\go\bin\go.exe" set "GOEXE=D:\Dev\Go\go\bin\go.exe"
if not defined GOEXE for /f "delims=" %%G in ('where go 2^>nul') do if not defined GOEXE set "GOEXE=%%G"
if not defined GOEXE (
  echo [x] 找不到 Go 编译器：请安装 Go，或把 go.exe 所在目录加入 PATH
  goto :fail
)

rem ---- 只有便携版才需要重定向缓存，系统安装版沿用默认 ----
if exist "D:\Dev\gopath" set "GOPATH=D:\Dev\gopath"
if exist "D:\Dev\gocache" set "GOCACHE=D:\Dev\gocache"
set "GOPROXY=https://goproxy.cn,direct"
set "GOTOOLCHAIN=local"
set "CGO_ENABLED=0"

rem ---- go-winres：可选 ----
set "GOWINRES="
if exist "D:\Dev\gopath\bin\go-winres.exe" set "GOWINRES=D:\Dev\gopath\bin\go-winres.exe"
if not defined GOWINRES for /f "delims=" %%G in ('where go-winres 2^>nul') do if not defined GOWINRES set "GOWINRES=%%G"

echo.
echo === 1/4 同步 index.html 到 pack\dist\ ===
if not exist pack\dist mkdir pack\dist
copy /y index.html pack\dist\index.html >nul
if errorlevel 1 goto :fail

echo.
echo === 2/4 生成图标 / 版本 / manifest 资源 ===
if defined GOWINRES (
  pushd pack\winres
  "!GOWINRES!" make --in winres.json --out rsrc --arch amd64
  set "RC=!errorlevel!"
  popd
  if not "!RC!"=="0" goto :fail
  rem go build 只会嵌入包目录 pack\ 下的 syso，把刚生成的那份同步过去
  copy /y pack\winres\rsrc_windows_amd64.syso pack\rsrc_windows_amd64.syso >nul
  if errorlevel 1 goto :fail
) else (
  echo [!] 未找到 go-winres，沿用已有 rsrc_windows_amd64.syso
)

echo.
echo === 3/4 编译单文件 exe ===
pushd pack
"!GOEXE!" build -trimpath -buildvcs=false -ldflags "-H=windowsgui -s -w" -o "..\GradeReport.exe" .
set "RC=!errorlevel!"
popd
if not "!RC!"=="0" goto :fail

echo.
echo === 4/4 结果 ===
for %%F in ("GradeReport.exe") do set "SZ=%%~zF"
set /a "MB=!SZ!/1048576"
echo   体积：!SZ! 字节（约 !MB! MB）
echo   路径：%~dp0GradeReport.exe
echo.
echo 构建完成。双击（或复制到桌面后双击）GradeReport.exe 即可运行。
goto :end

:fail
echo.
echo [x] 构建中断，请查看上面的错误信息。

:end
if "%~1"=="--nopause" goto :eof
pause
