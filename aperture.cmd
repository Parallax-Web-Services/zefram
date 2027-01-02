@echo off
setlocal
pushd "%~dp0" || exit /b 1
if not exist "vendor\parallax\cli\aperture.cmd" (
    echo Aperture is missing. Run composer install first. 1>&2
    popd
    exit /b 1
)
call "vendor\parallax\cli\aperture.cmd" %*
set "result=%errorlevel%"
popd
exit /b %result%
