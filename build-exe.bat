@echo off
cd /d %~dp0

echo ========================================
echo 🏗️  Building EXE for Production
echo ========================================

:: Kiểm tra Node.js
node --version >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo ❌ Node.js chưa được cài đặt hoặc không có trong PATH
    echo 👉 Vui lòng cài đặt Node.js từ: https://nodejs.org
    pause
    exit /b 1
)

:: Kiểm tra npm
npm --version >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo ❌ npm chưa được cài đặt
    pause
    exit /b 1
)

:: Cài đặt dependencies nếu chưa có
if not exist "node_modules" (
    echo 📦 Cài đặt dependencies...
    call npm install
    if %ERRORLEVEL% neq 0 (
        echo ❌ Lỗi cài đặt dependencies
        pause
        exit /b 1
    )
) else (
    echo ✅ Dependencies đã có sẵn
)

:: Kiểm tra pkg
npx pkg --version >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo 📦 Cài đặt pkg...
    call npm install -g pkg
    if %ERRORLEVEL% neq 0 (
        echo ❌ Lỗi cài đặt pkg
        pause
        exit /b 1
    )
)

:: Tạo thư mục dist nếu chưa có
if not exist "dist" (
    mkdir dist
)

:: Xóa file exe cũ nếu có
if exist "dist\ebay-search-tool.exe" (
    echo 🗑️  Xóa file exe cũ...
    del "dist\ebay-search-tool.exe"
)

echo 🔨 Bắt đầu build exe...
echo ⏳ Quá trình này có thể mất vài phút...

:: Build exe với cấu hình tối ưu
call npx pkg . --targets node18-win-x64 --out-path dist --compress GZip --options max_old_space_size=4096

if %ERRORLEVEL% neq 0 (
    echo ❌ Lỗi build exe
    pause
    exit /b 1
)

:: Kiểm tra file exe đã được tạo
if exist "dist\ebay-search-tool.exe" (
    echo ✅ Build thành công!
    echo 📁 File exe: dist\ebay-search-tool.exe
    
    :: Hiển thị kích thước file
    for %%A in ("dist\ebay-search-tool.exe") do (
        set size=%%~zA
        set /a sizeMB=!size!/1024/1024
        echo 📊 Kích thước: !sizeMB! MB
    )
    
    echo.
    echo 🎉 Hoàn thành! Bạn có thể copy file exe sang máy khác để sử dụng.
    echo 💡 Lưu ý: Máy đích cần có Google Chrome hoặc tool sẽ tự động sử dụng Chromium bundled.
    echo.
    
    :: Hỏi có muốn test exe không
    set /p test="🧪 Bạn có muốn test exe ngay bây giờ? (y/n): "
    if /i "%test%"=="y" (
        echo 🚀 Khởi động exe để test...
        start "" "dist\ebay-search-tool.exe"
    )
) else (
    echo ❌ Không tìm thấy file exe sau khi build
    pause
    exit /b 1
)

echo.
echo ✅ Hoàn tất!
pause