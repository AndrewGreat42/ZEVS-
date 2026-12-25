@echo off
setlocal
cd /d "%~dp0"
if not exist compose.yaml (
 echo Copy both demo files next to compose.yaml in the ZEVS folder.
 goto fail
)
if not exist zevs-demo.sql goto fail
docker compose exec -T -e PGCLIENTENCODING=UTF8 db sh -c "psql -X -v ON_ERROR_STOP=1 -U $POSTGRES_USER -d $POSTGRES_DB" < zevs-demo.sql
if errorlevel 1 goto fail
echo Done. Refresh ZEVS in your browser.
pause
exit /b 0
:fail
echo Check both demo files, Docker and the ZEVS backend.
pause
exit /b 1
