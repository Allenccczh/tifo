# TLS certificates

Manage and renew `cuji-dev.cloud` certificates in the Tencent Cloud SSL Certificate Service:

<https://console.cloud.tencent.com/ssl>

Download the Nginx bundle and place its public certificate bundle here:

- `cuji-dev.cloud_bundle.pem`

Keep the private key in the ignored local path
`conf/ssl/cuji-dev.cloud.key`.

## Uploading a renewed certificate

1. Extract the Tencent Cloud Nginx archive and verify the certificate subject is
   `cuji-dev.cloud`, its expiry date is correct, and its private key matches.
2. Back up the current PEM bundle and key **outside the repository**, then
   replace the two files above. The private key is sensitive: never print,
   commit, or share it.
3. Upload the files to a temporary directory on the production host:

   ```bash
   scp -i conf/sshkey_cuji_beijing.pem \
     server/ssl/cuji-dev.cloud_bundle.pem \
     conf/ssl/cuji-dev.cloud.key \
     ubuntu@49.233.75.47:/tmp/cuji-cert-refresh/
   ```

4. SSH to the server, install the files, validate them in a fresh Nginx
   container, then recreate **only** Nginx so its read-only `ssl/` bind mount
   is refreshed:

   ```bash
   ssh -i conf/sshkey_cuji_beijing.pem ubuntu@49.233.75.47
   cd /home/ubuntu/cuji/server
   install -m 644 /tmp/cuji-cert-refresh/cuji-dev.cloud_bundle.pem ssl/cuji-dev.cloud_bundle.pem
   install -m 600 /tmp/cuji-cert-refresh/cuji-dev.cloud.key ssl/cuji-dev.cloud.key
   docker compose --env-file .env.production run --rm --no-deps -T nginx nginx -t
   docker compose --env-file .env.production up -d --force-recreate --no-deps nginx
   docker compose --env-file .env.production exec -T nginx nginx -t
   rm -rf /tmp/cuji-cert-refresh
   ```

5. Verify externally without bypassing TLS verification:

   ```bash
   curl -fsS https://cuji-dev.cloud/api/v1/status
   ```

Do not use `nginx -s reload` alone after a directory replacement: the running
container can retain a bind mount to the old `ssl/` directory.
