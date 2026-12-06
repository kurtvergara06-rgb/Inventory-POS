#!/bin/sh
set -eu
cd /var/www/html
. ./docker/environment.sh
if [ "${1:-}" != "apache2-foreground" ]; then
    exec "$@"
fi
port="${PORT:-10000}"
case "$port" in *[!0-9]*|'') echo 'PORT must be numeric.' >&2; exit 1 ;; esac
[ "$port" -ge 1024 ] && [ "$port" -le 65535 ] || exit 1
printf 'Listen %s\n' "$port" > /etc/apache2/ports.conf
sed -i "s/<VirtualHost \*:10000>/<VirtualHost *:$port>/" /etc/apache2/sites-available/000-default.conf
# Keep the small staging service within its memory allocation.
printf '<IfModule mpm_prefork_module>\nStartServers 1\nMinSpareServers 1\nMaxSpareServers 2\nMaxRequestWorkers 3\nMaxConnectionsPerChild 500\n</IfModule>\n' > /etc/apache2/conf-enabled/staging-workers.conf
if [ "${STAGING_ACCESS_ENABLED:-false}" = "true" ]; then
    : "${STAGING_ACCESS_USERNAME:?Set the staging access username}"
    : "${STAGING_ACCESS_PASSWORD:?Set the staging access password}"
    [ "${#STAGING_ACCESS_PASSWORD}" -ge 16 ] || { echo 'Staging password must have at least 16 characters.' >&2; exit 1; }
    printf '%s\n' "$STAGING_ACCESS_PASSWORD" | htpasswd -i -B -c /etc/apache2/staging.htpasswd "$STAGING_ACCESS_USERNAME"
    chown root:www-data /etc/apache2/staging.htpasswd
    chmod 640 /etc/apache2/staging.htpasswd
    cat > /etc/apache2/staging-access.conf <<'CONF'
<Location "/">
    AuthType Basic
    AuthName "Private staging"
    AuthUserFile /etc/apache2/staging.htpasswd
    <RequireAny>
        # THE_REQUEST survives Laravel's internal rewrite to index.php.
        Require expr "%{THE_REQUEST} =~ m#^(GET|HEAD) /up HTTP/[0-9.]+$#"
        Require valid-user
    </RequireAny>
</Location>
CONF
else
    rm -f /etc/apache2/staging-access.conf
fi
mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs
chown -R www-data:www-data storage bootstrap/cache
php artisan config:cache
# Free Render has no pre-deploy command; pending migrations run before HTTP starts.
if [ "${RUN_STARTUP_MIGRATIONS:-false}" = "true" ]; then
    sh docker/release.sh
fi
if [ "${STAGING_TEST_ACCOUNTS_ENABLED:-false}" = "true" ]; then
    php artisan workspace:provision-test-accounts --no-interaction
fi
if [ -n "${BOOTSTRAP_ADMIN_EMAIL:-}" ]; then
    php artisan workspace:bootstrap-admin "$BOOTSTRAP_ADMIN_EMAIL" --when-ready --no-interaction
fi
php artisan storage:link
exec "$@"
