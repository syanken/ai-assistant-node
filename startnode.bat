@echo off
REM 设置当前目录为批处理文件所在的目录
REM cd /d %~dp0

REM 执行Python脚本
node index.js

REM 暂停以查看输出（可选）
pause