#!/bin/sh
set -eu
cd /var/www/html
. ./docker/environment.sh
# Free staging invokes this before HTTP startup. Pending migrations and role setup are idempotent.
php artisan migrate --force --no-interaction
php artisan workspace:initialize --no-interaction
