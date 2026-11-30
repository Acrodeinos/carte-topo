@echo off
rem Lancement par double-clic sous Windows : délègue à start.ps1 (aucune option).
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1"
if errorlevel 1 pause
