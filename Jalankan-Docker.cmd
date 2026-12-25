@echo off
setlocal
cd /d "%~dp0"
set "PATH=%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin;%PATH%"
if not exist .env.local (
 echo File .env.local belum tersedia.
 goto gagal
)
docker version --format "{{.Server.Version}}" >nul 2>&1
if errorlevel 1 (
 echo Membuka Docker Desktop. Tunggu hingga Engine running.
 if exist "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe" (
  start "" "%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe"
 ) else (
  docker desktop start --detach
 )
)
for /l %%i in (1,1,60) do (
 docker version --format "{{.Server.Version}}" >nul 2>&1 && goto siap
 timeout /t 3 /nobreak >nul
)
docker version
echo Engine belum siap. Cek pesan Docker Desktop.
goto gagal
:siap
docker compose --env-file .env.local up -d --build --wait || goto gagal
docker compose --env-file .env.local ps
node --env-file=.env.local scripts/test-docker.mjs --running || goto gagal
start "" "http://localhost:8080/login/"
exit /b 0
:gagal
echo Proses belum selesai. Periksa pesan di atas.
pause
exit /b 1
