@echo off
title FileSure Company Search - Local Server
cd /d "%~dp0"
echo Starting local server at http://localhost:8000 ...
echo Keep this window open while testing. Press Ctrl+C to stop.
start "" "http://localhost:8000/"
python -m http.server 8000
pause
