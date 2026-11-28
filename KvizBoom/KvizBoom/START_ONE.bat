@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title КвізБум — сервер + Cloudflare Tunnel

if not exist cloudflared.exe (
 echo cloudflared.exe не знайдено. Завантаж його з офіційного сайту Cloudflare.
 pause
 exit /b 1
)
if not exist server.py (
 echo server.py не знайдено.
 pause
 exit /b 1
)

where python >nul 2>&1
if errorlevel 1 (
 echo Python не знайдено. Встанови Python 3 та повтори запуск.
 pause
 exit /b 1
)

echo.
echo === КВІЗБУМ: запуск сервера ===
echo.
echo Якщо плануєш LAN/Wi-Fi підключення без тунелю, можна окремо дозволити порт 8000.
echo Це запустить старий скрипт із запитом адміністратора.
choice /c YN /m "Налаштувати LAN брандмауер зараз"
if errorlevel 2 goto skipfw
if exist allow_firewall.bat call allow_firewall.bat
:skipfw
echo.
start "КвізБум — сервер" cmd /k "cd /d ""%~dp0"" && python server.py"

echo Очікування запуску сервера...
timeout /t 4 /nobreak >nul

echo.
echo Запускається Cloudflare Tunnel. Зачекай появи URL trycloudflare.com.
echo Посилання буде доступне людям, яким ти його надішлеш; не публікуй його без потреби.
echo Для локального доступу телефоном у Wi-Fi може знадобитися правило брандмауера.
echo.
echo.
cloudflared.exe tunnel --url http://localhost:8000 --protocol http2

echo.
echo Тунель зупинився. Серверне вікно можна закрити окремо.
pause
