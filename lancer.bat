@echo off
chcp 65001 >nul
title Echec et Libre
set PYTHONUTF8=1
where py >nul 2>nul && (py -3 "%~dp0outils\serveur.py" & goto :eof)
where python >nul 2>nul && (python "%~dp0outils\serveur.py" & goto :eof)
echo Python est introuvable sur ce PC.
pause
