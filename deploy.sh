#!/usr/bin/env bash
# ── Logsy Manual Deploy ──
# Uso: ./deploy.sh [--build-only] [--restart-only]
#
# Prerequisiti:
#   - SSH key configurata per accesso alla VM
#   - Docker e Docker Compose installati sulla VM
#
# Variabili (override con export prima di lanciare):
#   VM_HOST  — IP o hostname della VM  (default: 4.180.2.156)
#   VM_USER  — utente SSH              (default: vanilla)
#   VM_KEY   — path della chiave SSH   (default: ~/.ssh/myVm_key.pem)
#   PROJECT  — path del progetto sulla VM (default: /home/vanilla/logsy)

set -euo pipefail

# ── Config ──
VM_HOST="${VM_HOST:-4.180.2.156}"
VM_USER="${VM_USER:-vanilla}"
VM_KEY="${VM_KEY:-$HOME/laboratorio/myVm_key.pem}"
PROJECT="${PROJECT:-/home/vanilla/logsy}"
HEALTH_URL="https://logsy.it/api/auth/csrf-token"
HEALTH_RETRIES=12
HEALTH_WAIT=5

# ── Colori ──
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

info()  { echo -e "${GREEN}[INFO]${NC} $*"; }
warn()  { echo -e "${YELLOW}[WARN]${NC} $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*"; }

# ── Flags ──
BUILD_ONLY=false
RESTART_ONLY=false

for arg in "$@"; do
  case "$arg" in
    --build-only)   BUILD_ONLY=true ;;
    --restart-only) RESTART_ONLY=true ;;
    --help|-h)
      echo "Uso: $0 [--build-only] [--restart-only]"
      echo "  --build-only    Solo git pull + docker compose build (no restart)"
      echo "  --restart-only  Solo restart servizi (no pull/build)"
      exit 0 ;;
    *) error "Flag sconosciuto: $arg"; exit 1 ;;
  esac
done

# ── SSH wrapper ──
ssh_cmd() {
  ssh -o StrictHostKeyChecking=accept-new -i "$VM_KEY" "${VM_USER}@${VM_HOST}" "$@"
}

# ── Step 1: Sync code ──
if [ "$RESTART_ONLY" = false ]; then
  info "Sincronizzazione codice sulla VM..."
  ssh_cmd "cd '$PROJECT' && git fetch origin master && git reset --hard origin/master"
fi

# ── Step 2: Build ──
if [ "$RESTART_ONLY" = false ]; then
  info "Build immagini Docker..."
  ssh_cmd "cd '$PROJECT' && docker compose build"
fi

if [ "$BUILD_ONLY" = true ]; then
  info "Build completato (--build-only). Nessun restart."
  exit 0
fi

# ── Step 3: Restart ──
info "Restart servizi..."
ssh_cmd "cd '$PROJECT' && docker compose up -d --force-recreate --remove-orphans"

# ── Step 4: Health check ──
info "Attendo che l'API sia pronta..."
healthy=false
for i in $(seq 1 $HEALTH_RETRIES); do
  sleep "$HEALTH_WAIT"
  if ssh_cmd "curl -sf '$HEALTH_URL' > /dev/null 2>&1"; then
    healthy=true
    break
  fi
  warn "Tentativo $i/$HEALTH_RETRIES - API non ancora pronta..."
done

if [ "$healthy" = true ]; then
  info "Deploy completato con successo!"
  echo ""
  info "Servizi attivi:"
  ssh_cmd "cd '$PROJECT' && docker compose ps --format 'table {{.Name}}\t{{.Status}}\t{{.Ports}}'"
else
  error "Health check fallito dopo $HEALTH_RETRIES tentativi!"
  echo ""
  error "Ultimi log dell'API:"
  ssh_cmd "cd '$PROJECT' && docker compose logs --tail=80 auth_api"
  exit 1
fi

# ── Step 5: Cleanup ──
info "Pulizia immagini vecchie..."
ssh_cmd "docker image prune -f" 2>/dev/null || true

echo ""
info "Verifica manuale:"
echo "  curl -I https://logsy.it"
echo "  curl -sf https://logsy.it/api/auth/csrf-token | head"
