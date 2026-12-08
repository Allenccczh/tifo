#!/bin/bash
set -e

# ============================================================
# CuJi Server — One-click deploy from local to Tencent Cloud
# ============================================================
#
# Usage (run from repo root or server/ directory):
#   bash server/deploy.sh              # Upload, build, restart
#   bash server/deploy.sh --seed       # Upload, build, restart, seed DB
#   bash server/deploy.sh --logs       # Tail remote logs
#   bash server/deploy.sh --down       # Stop remote services
#   bash server/deploy.sh --status     # Show remote service status
#   bash server/deploy.sh --ssh        # Open SSH session
#   SKIP_ADMIN_BUILD=1 bash server/deploy.sh  # Reuse existing public/admin output
# ============================================================

# --- Configuration ---
SERVER_IP="49.233.75.47"
SERVER_USER="ubuntu"
REMOTE_DIR="/home/ubuntu/cuji/server"
ENV_FILE=".env.production"

# Resolve paths relative to this script
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SERVER_DIR="$SCRIPT_DIR"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

# Find SSH key — copy to /tmp with correct permissions (WSL NTFS workaround)
SSH_KEY_SRC="$REPO_ROOT/conf/sshkey_cuji_beijing.pem"
if [ ! -f "$SSH_KEY_SRC" ]; then
  echo "ERROR: SSH key not found at $SSH_KEY_SRC"
  exit 1
fi
SSH_KEY="/tmp/cuji_deploy_key.pem"
cp "$SSH_KEY_SRC" "$SSH_KEY"
chmod 600 "$SSH_KEY"

REMOTE="$SERVER_USER@$SERVER_IP"
SSH_OPTS="-i $SSH_KEY -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10 -o ServerAliveInterval=10 -o ServerAliveCountMax=3"
SSH_CMD="ssh $SSH_OPTS $REMOTE"
SCP_CMD="scp $SSH_OPTS"
RSYNC_RSH="ssh $SSH_OPTS"

# --- Helper: run command on remote ---
remote() {
  $SSH_CMD "$@"
}

# --- Subcommands ---
case "$1" in
  --logs)
    remote "cd $REMOTE_DIR && docker compose --env-file $ENV_FILE logs -f --tail 100"
    exit 0
    ;;
  --down)
    echo "Stopping remote services..."
    remote "cd $REMOTE_DIR && docker compose --env-file $ENV_FILE down"
    exit 0
    ;;
  --status)
    remote "cd $REMOTE_DIR && docker compose --env-file $ENV_FILE ps"
    exit 0
    ;;
  --ssh)
    $SSH_CMD
    exit 0
    ;;
esac

# --- Step 0: Build admin panel ---
if [ "${SKIP_ADMIN_BUILD:-0}" = "1" ]; then
  echo "==> Skipping admin build (SKIP_ADMIN_BUILD=1). Using existing $SERVER_DIR/public/admin/"
else
  echo "==> Building admin panel..."
  cd "$REPO_ROOT"
  pnpm --filter admin build
  # Clear the destination first: admin bundles are content-hashed, so stale files
  # never get overwritten and would otherwise accumulate and ship on every deploy.
  # Only safe on this branch; the SKIP_ADMIN_BUILD path deliberately reuses output.
  rm -rf "$SERVER_DIR/public/admin"
  mkdir -p "$SERVER_DIR/public/admin"
  cp -r "$REPO_ROOT/admin/dist/"* "$SERVER_DIR/public/admin/"
  echo "    Admin panel built."
fi

# --- Step 0.5: Stage shared scripts into server/ for Docker build ---
# server/package.json's `version:stamp` runs `node ../scripts/generate-version.js`.
# Inside the Docker image WORKDIR=/app, so `../scripts/` must resolve to `/scripts/`.
# We copy the shared script into a folder that ships inside the build context, then
# the Dockerfile copies it to /scripts.
echo "==> Staging shared scripts..."
mkdir -p "$SERVER_DIR/.deploy-scripts"
cp "$REPO_ROOT/scripts/generate-version.js" "$SERVER_DIR/.deploy-scripts/generate-version.js"

# --- Step 1: Pack server files ---
echo "==> Packing server files..."
TARBALL="/tmp/cuji-server-deploy.tar.gz"
tar czf "$TARBALL" \
  -C "$REPO_ROOT" \
  --exclude='server/node_modules' \
  --exclude='server/dist' \
  --exclude='server/runtime' \
  --exclude='server/coverage' \
  --exclude='server/.env' \
  --exclude='server/.env.development' \
  --exclude='server/ssl' \
  server/
echo "    Packed $(du -h "$TARBALL" | cut -f1)"

# --- Step 2: Upload to server ---
echo "==> Uploading to $SERVER_IP..."
remote "mkdir -p /home/ubuntu/cuji"
if command -v rsync >/dev/null 2>&1; then
  rsync -az --partial --progress -e "$RSYNC_RSH" "$TARBALL" "$REMOTE:/home/ubuntu/cuji/server-deploy.tar.gz"
else
  echo "    rsync not found locally; falling back to scp."
  $SCP_CMD "$TARBALL" "$REMOTE:/home/ubuntu/cuji/server-deploy.tar.gz"
fi
echo "    Upload complete."

# --- Step 3: Extract on server (preserve local secrets) ---
echo "==> Extracting on server..."
remote "cd /home/ubuntu/cuji && \
  if [ -f $REMOTE_DIR/$ENV_FILE ]; then cp $REMOTE_DIR/$ENV_FILE /tmp/cuji-env-backup; fi && \
  if [ -d $REMOTE_DIR/ssl ]; then mv $REMOTE_DIR/ssl /tmp/cuji-ssl-backup; fi && \
  rm -rf $REMOTE_DIR && \
  tar xzf server-deploy.tar.gz && \
  rm server-deploy.tar.gz && \
  if [ -f /tmp/cuji-env-backup ]; then mv /tmp/cuji-env-backup $REMOTE_DIR/$ENV_FILE; fi && \
  if [ -d /tmp/cuji-ssl-backup ]; then mv /tmp/cuji-ssl-backup $REMOTE_DIR/ssl; fi"
echo "    Extracted."

# --- Step 4: Check .env.production exists ---
HAS_ENV=$(remote "test -f $REMOTE_DIR/$ENV_FILE && echo yes || echo no")
if [ "$HAS_ENV" = "no" ]; then
  echo ""
  echo "ERROR: $ENV_FILE not found on server."
  echo "First-time setup: SSH in and create it:"
  echo "  bash server/deploy.sh --ssh"
  echo "  cd $REMOTE_DIR"
  echo "  cp .env.production.template .env.production"
  echo "  nano .env.production   # fill in secrets"
  echo ""
  echo "Then re-run: bash server/deploy.sh"
  exit 1
fi

# --- Step 4b: Check secrets satisfy the server's boot-time validation ---
# The API refuses to start on missing or invalid production credentials;
# catching it here avoids a restart loop with the old container already torn down.
SECRETS_OK=$(remote "cd $REMOTE_DIR && awk -F= '
  /^JWT_SECRET=/     { jwt = substr(\$0, index(\$0, \"=\") + 1) }
  /^ENCRYPTION_KEY=/ { key = substr(\$0, index(\$0, \"=\") + 1) }
  /^TENCENTCLOUD_SECRET_ID=/  { tcid = substr(\$0, index(\$0, \"=\") + 1) }
  /^TENCENTCLOUD_SECRET_KEY=/ { tckey = substr(\$0, index(\$0, \"=\") + 1) }
  END {
    if (length(jwt) < 32) { print \"JWT_SECRET must be at least 32 characters\"; bad = 1 }
    else if (jwt ~ /^[[:space:]]|[[:space:]]\$/) { print \"JWT_SECRET must not have leading or trailing whitespace\"; bad = 1 }
    if (key !~ /^[0-9a-fA-F]{64}\$/) { print \"ENCRYPTION_KEY must be 64 hex chars, no surrounding whitespace\"; bad = 1 }
    if (length(tcid) == 0) { print \"TENCENTCLOUD_SECRET_ID is required\"; bad = 1 }
    else if (tcid ~ /^[[:space:]]|[[:space:]]\$/) { print \"TENCENTCLOUD_SECRET_ID must not have surrounding whitespace\"; bad = 1 }
    if (length(tckey) == 0) { print \"TENCENTCLOUD_SECRET_KEY is required\"; bad = 1 }
    else if (tckey ~ /^[[:space:]]|[[:space:]]\$/) { print \"TENCENTCLOUD_SECRET_KEY must not have surrounding whitespace\"; bad = 1 }
    if (!bad) print \"ok\"
  }' $ENV_FILE")
if [ "$SECRETS_OK" != "ok" ]; then
  echo ""
  echo "ERROR: $ENV_FILE would fail boot validation:"
  echo "$SECRETS_OK" | sed 's/^/  - /'
  echo ""
  echo "Fix it on the server (bash server/deploy.sh --ssh), then re-run the deploy."
  echo "Note: changing JWT_SECRET invalidates every issued token — users must re-login."
  exit 1
fi

# --- Step 5: Build and start ---
echo "==> Building Docker image..."
remote "cd $REMOTE_DIR && docker compose --env-file $ENV_FILE build"

echo "==> Starting services..."
remote "cd $REMOTE_DIR && docker compose --env-file $ENV_FILE up -d"

echo "==> Waiting for server to start..."
sleep 8

# --- Step 6: Verify ---
HEALTH=$(remote "curl -s -o /dev/null -w '%{http_code}' -k https://localhost/api/v1/dict/positions" || echo "000")
if [ "$HEALTH" = "200" ] || [ "$HEALTH" = "304" ]; then
  echo "    API is healthy (HTTP $HEALTH)"
else
  echo "    WARNING: API returned HTTP $HEALTH — check logs:"
  echo "    bash server/deploy.sh --logs"
fi

# --- Step 7: Seed if requested ---
if [ "$1" = "--seed" ]; then
  echo "==> Seeding database..."
  remote "cd $REMOTE_DIR && docker compose --env-file $ENV_FILE exec server \
    ./node_modules/.bin/ts-node --compiler-options '{\"module\":\"CommonJS\"}' prisma/seed.ts"
  echo "    Database seeded."
fi

# --- Done ---
echo ""
echo "Deploy complete!"
echo "  API: https://$SERVER_IP/api/v1"
echo ""
echo "Commands:"
echo "  bash server/deploy.sh --status   # service status"
echo "  bash server/deploy.sh --logs     # tail logs"
echo "  bash server/deploy.sh --down     # stop services"
echo "  bash server/deploy.sh --ssh      # SSH session"
