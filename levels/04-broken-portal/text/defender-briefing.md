## Book II · Ch. 2 Mission: Patch OWASP API Flaws (Marrow · GhostShell)

Log in as `secops` (`sudo` available) and harden `/etc/portal/security.conf` (reloaded live on every request):
1. Set `ENFORCE_OWNER_CHECK=yes`
2. Set `ENABLE_DEBUG_STATUS=no`
3. Rotate `JWT_SECRET` to a strong random value (>=32 chars)
4. Tighten `/etc/portal/security.conf` to `640` (`root:portal`) without breaking `/api/health` or `courier`'s own shipment access.
