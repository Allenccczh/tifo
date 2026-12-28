# Client Version Routing Config (`client-config/`)

Mounted read-only into `server-nginx-1` at `/etc/nginx/client-config/` and served at `https://cuji-dev.cloud/client-config/` with `Cache-Control: no-store`.

Place per-version JSON files named `config-<PRODUCT_VERSION>.json` (for example `config-2.0.8.json`) on the production host at `/home/ubuntu/cuji/server/client-config/`:

```json
{
  "serverUrl": "https://dev.cuji-dev.cloud"
}
```

- Missing/404 or invalid files automatically fall back to the build-time production server (`https://cuji-dev.cloud`).
- Allowed `serverUrl` values are restricted by `TARO_APP_ALLOWED_SERVER_URLS` in `app/.env.production` (`https://cuji-dev.cloud`, `https://dev.cuji-dev.cloud`).
- Before publishing an approved release to users, update the production API first, then change `serverUrl` back to `https://cuji-dev.cloud` (or delete the file), and finally click Publish in WeChat MP Admin.
