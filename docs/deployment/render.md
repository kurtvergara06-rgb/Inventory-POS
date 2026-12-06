# Render free staging

Deploy `main` using the root `render.yaml` Blueprint. The Blueprint source branch and web service branch must both be `main`; development remains on `feature/project-foundation`. Use this Blueprint in the confirmed My Workspace. Both web and PostgreSQL compute plans are `free`; no paid disk, worker, pre-deploy command or service is requested. Keep Blueprint infrastructure auto-sync off. Enable web auto-deploy as After CI Checks Pass (`autoDeployTrigger: checksPass`): pushes to `main` deploy automatically only after GitHub checks pass; pushes to the development branch do not deploy this service. Review the infrastructure plan before applying it. Do not adopt or modify existing services. Real store operations remain on hold.

## Free-tier constraints

Render's [free service documentation](https://render.com/docs/free) is the source for current limits:

- Free web services sleep after 15 minutes idle and can take around a minute to wake.
- Uploads live on an ephemeral filesystem and disappear on sleep, restart or redeploy. PostgreSQL rows can still reference those missing images. Use disposable sample uploads only; persistent object storage is not configured.
- Free PostgreSQL has 1 GB storage, expires after 30 days, and has no managed backups. Render deletes it after the subsequent 14-day upgrade grace period. There is no automatic paid upgrade or renewal configured here. Export disposable staging data before expiry if needed; do not store real operational records.
- Only one free PostgreSQL database is allowed per workspace. Free web hours are shared across the workspace, so existing projects can consume the allowance. Included bandwidth/build limits also apply. Keep billing unconfigured for this free-only setup; Render can suspend services or builds when allowances are exhausted.
- Free web services have no Shell, SSH, one-off jobs, persistent disk or pre-deploy command. SMTP ports 25, 465 and 587 are blocked.

The image uses PHP 8.4 for the production lockfile and Node 22 to compile assets. Local Herd configuration is unchanged. No secrets or local data are copied into the image.

## Private configuration and mail

Render generates a stable `APP_KEY`. The optional Basic-auth credentials remain unused while `STAGING_ACCESS_ENABLED=false`. Startup adds Laravel's `base64:` prefix without changing key bytes. Preserve APP_KEY across deploys/restores; never regenerate it routinely. APP_URL defaults to Render's HTTPS external URL; set it explicitly for a custom domain.

Supply these manual environment values privately in Render:

- `MAIL_URL`: a provider-supported SMTP DSN using an allowed port such as **2525**, for example `smtp://USERNAME:PASSWORD@SMTP_HOST:2525`. URL-encode credentials and require provider-supported STARTTLS. Confirm the provider offers a suitable free allowance. Ports 25/465/587 will not work on free web services. An HTTPS mail provider is another option but would need a separately configured supported integration.
- `MAIL_FROM_ADDRESS`: the provider-verified sender address.
- `BOOTSTRAP_ADMIN_EMAIL`: the exact email address of the intended first Administrator. This does not create an account, password or email-verification exemption.

SMTP sends synchronously; no worker is needed. Verify actual email delivery before inviting users. Failed mail is not silently logged as successful delivery. Never post credentials in chat or commit them.

The owner disabled the additional browser Basic-auth prompt (`STAGING_ACCESS_ENABLED=false`). Visitors go directly to the normal application login page; the home route redirects unauthenticated visitors to `/login`. Laravel authentication, email verification, roles and branch permissions remain enforced for protected workspaces. The login/registration pages, health check and public assets can be reached without a staging password. This public staging URL is not a private-network service.

## Startup and first Administrator

Free Render has no pre-deploy hook. With `RUN_STARTUP_MIGRATIONS=true`, the entrypoint applies pending migrations and idempotently initializes the four role templates before starting Apache. A failure stops startup. This happens on cold starts and restarts too, so review migrations before each approved deployment and use this only for disposable single-instance staging. There is no destructive reset or browser/local data import. Startup changes can affect the existing database even if the new image fails later; rolling back an image does not undo migrations.

1. Approve the reviewed free plan, provide the manual values, and wait for successful Docker build and `/up` health check.
2. Open staging, register using the exact BOOTSTRAP_ADMIN_EMAIL and a unique strong password, and verify the delivered email link.
3. Manually redeploy the web service after verification. On startup, the guarded bootstrap promotes the configured account only if it is verified, active, unassigned, not rejected and no Administrator exists. The role assignment and audit event commit together. A missing/unverified account or existing Administrator is skipped without blocking normal startup. Database or audit failures still stop startup.
4. Remove BOOTSTRAP_ADMIN_EMAIL after successful promotion and save the environment change. Use application governance for all later accounts and branch assignments. Do not use shared test passwords.

The explicit operator command `php artisan workspace:bootstrap-admin owner@example.com` remains available in a trusted environment connected to the staging database, but Render Shell is unavailable on free web services. No web endpoint for promotion or verification bypass is introduced.

## Verification

The owner runs isolated PostgreSQL tests, production build/type checks and browser verification. Check the normal login page, protected-route redirects, HTTPS redirects, secure cookies, signed verification links, password reset on an allowed mail port, first-admin promotion/refusal, role/branch scope, Manila receiving dates, checkout/refunds and known/unknown-cost reporting. Expect disposable uploaded files to disappear after redeploy. No build, runtime test or migration is implied by source-only validation. This setup is for temporary staging only.

## Continuous integration and deployment

GitHub Actions `.github/workflows/tests.yml` runs on pushes to main and feature/project-foundation and on pull requests. It builds the frontend, checks formatting/lint/types and runs regression tests with isolated PostgreSQL 17. Render waits for the main commit checks before deploying. A failed check blocks automatic deployment; fix it and push a new commit rather than bypassing the check. Manual deploy remains available for an intentional operational action. Blueprint infrastructure changes still require separate review and sync. Keep both compute plans free and normal application authentication enabled.

### GitHub repository access

Render's GitHub installation must include `kurtvergara06-rgb/Inventory-POS` in its allowed repositories. In the web service Settings, select this repository through **Source → Edit → Git Provider**, keep branch **main** and runtime **Docker**, and retain **After CI Checks Pass**. A public repository URL alone does not provide the connected-provider events needed for automatic deployment. Preserve existing repository selections when configuring GitHub access; do not disconnect other projects.

Verify delivery by checking that a new main commit passes GitHub Actions and creates an automatic Render deploy for the same commit. A saved auto-deploy option alone does not prove that the GitHub integration is connected.

## Explicit staging test accounts

The owner may opt in to `workspace:provision-test-accounts` for the four fixed test addresses: admin@test.com (Administrator), manager@test.com (Manager), inventory@test.com (Inventory Officer), and cashier@test.com (Cashier). This creates no branches, inventory or transactions. The command requires Render mode, the exact `inventory_pos_staging` PostgreSQL database, `STAGING_TEST_ACCOUNTS_ENABLED=true`, and a privately supplied `STAGING_TEST_ACCOUNTS_PASSWORD`. It never embeds that value in source, output or audit metadata.

These specific accounts receive operator-approved email status for staging access without SMTP; no verification email is sent. Public registration and normal email-verification policy remain unchanged. Each user, role attachment and audit event is created in one transaction. Existing email addresses are skipped without password reset, verification, reactivation or reassignment. Reruns never recreate or change existing accounts.

Once provisioning is confirmed, set `STAGING_TEST_ACCOUNTS_ENABLED=false`, clear the temporary credential variable, and redeploy to remove it from the running environment. User password hashes remain in PostgreSQL. Assign branches and registers through the normal Administrator workflows before operational testing. Never enable this provisioning on a real operational database.
