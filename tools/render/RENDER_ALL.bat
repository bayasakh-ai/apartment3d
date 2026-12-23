@echo off
title Bayasakh3D - render all apartments
cd /d "%~dp0"
set "BL="
for /f "delims=" %%d in ('dir /b /ad /on "%ProgramFiles%\Blender Foundation" 2^>nul') do if exist "%ProgramFiles%\Blender Foundation\%%d\blender.exe" set "BL=%ProgramFiles%\Blender Foundation\%%d\blender.exe"
if not defined BL if exist "%ProgramFiles(x86)%\Steam\steamapps\common\Blender\blender.exe" set "BL=%ProgramFiles(x86)%\Steam\steamapps\common\Blender\blender.exe"
if not defined BL (
  echo Blender was not found. Drag blender.exe into this window and press Enter:
  set /p BL=
)
if defined BL set "BL=%BL:"=%"
echo Using: %BL%
for %%f in (Apartment*.blend) do (
  echo.
  echo ===== %%f =====
  "%BL%" -b "%%f" --python-text RENDER_ALL_360
)
echo.
echo FINISHED. Send back the folders tour_A, tour_B, tour_C, tour_D, tour_E and tour_F.
pause
