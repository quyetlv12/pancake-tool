@echo off
cd /d %~dp0

echo ==========================
echo 🚀 Starting project...
echo ==========================

:: Check NVM installed
where nvm >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo ❌ NVM chưa được cài đặt.
    echo 👉 Vui lòng tải và cài NVM for Windows tại: https://github.com/coreybutler/nvm-windows/releases
    pause
    exit /b
)

:: Install Node.js 20 nếu chưa có
nvm list | findstr "20." >nul
if %ERRORLEVEL% neq 0 (
    echo 🔽 Cài Node.js 20...
    nvm install 20
)

:: Check node_modules
if not exist "node_modules" (
    echo 📦 Chưa có node_modules → chạy npm install...
    call npm install
) else (
    echo ✅ Đã có node_modules, bỏ qua bước cài đặt.
)

:: Run project
echo ▶️  Khởi động tool...
start cmd /k "npm start"
