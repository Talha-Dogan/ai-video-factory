@echo off
setlocal
cd /d "%~dp0" || goto :failed
docker info >nul 2>&1
if errorlevel 1 (
  echo Docker Desktop baslatiliyor. Bu islem bir dakika surebilir...
  docker desktop start --timeout 120 || goto :failed
)
echo PostgreSQL ve Redis baslatiliyor...
docker compose up -d --wait || goto :failed
echo Veritabani tablolari kontrol ediliyor...
call node_modules\.bin\prisma.cmd migrate deploy --config prisma7.config.ts || goto :failed
echo Panel hazir oldugunda asagidaki Local adresini tarayicida acin.
if not exist "node_modules\@remotion\renderer\package.json" (
  echo Video editoru ve render paketleri kuruluyor...
  call npm.cmd install --save-exact remotion@4 @remotion/player@4 @remotion/renderer@4 @remotion/bundler@4 three esbuild
  if errorlevel 1 echo Render paketleri kurulamadi. Icerik uretimine devam edebilirsiniz.
)
node scripts\studio.mjs
if errorlevel 1 goto :failed
exit /b 0

:failed
echo Baslatma tamamlanamadi. Yukaridaki hata mesajini kontrol edin.
pause
exit /b 1
