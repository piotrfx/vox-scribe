#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════
#  VoxScribe — Production deployment (Dell R550 / Proxmox VM/LXC)
#  Tested on: Ubuntu 24.04 LTS
# ═══════════════════════════════════════════════════════════════════
set -euo pipefail
IFS=$'\n\t'

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
BLUE='\033[0;34m'; CYAN='\033[0;36m'; BOLD='\033[1m'; RESET='\033[0m'

step() { echo -e "\n${BOLD}${BLUE}── Step ${1}/6 ──${RESET}  ${BOLD}${2}${RESET}"; }
ok()   { echo -e "  ${GREEN}✓${RESET}  ${1}"; }
warn() { echo -e "  ${YELLOW}⚠${RESET}  ${1}"; }
err()  { echo -e "  ${RED}✗${RESET}  ${1}" >&2; }
info() { echo -e "  ${CYAN}→${RESET}  ${1}"; }
die()  { err "$1"; exit 1; }

APP_PORT="${APP_PORT:-3300}"

echo -e "\n${BOLD}VoxScribe — Production Deploy${RESET}\n"

# ── Step 1: Prerequisites ──
step "1" "Checking prerequisites"

command -v docker &>/dev/null || die "Docker not installed"
ok "Docker available"

docker compose version &>/dev/null || die "Docker Compose v2 not found"
ok "Docker Compose v2 available"

# ── Step 2: Environment ──
step "2" "Environment"

if [ ! -f .env ]; then
  cp .env.example .env
  ok "Created .env from .env.example"
else
  ok ".env exists"
fi

# ── Step 3: Docker network ──
step "3" "Docker network"

if ! docker network inspect proxy-tier &>/dev/null 2>&1; then
  docker network create proxy-tier
  ok "Created proxy-tier network"
else
  ok "proxy-tier network exists"
fi

# ── Step 4: Build & start ──
step "4" "Build & start containers"

docker compose up -d --build
ok "Containers running"

# ── Step 5: Model pre-download ──
step "5" "Pre-downloading models (background)"

info "Downloading Whisper medium model (first run only)..."
docker compose exec -T backend python3 -c "
import whisper
print('Downloading Whisper medium model...')
whisper.load_model('medium', device='cpu')
print('Model ready.')
" || warn "Model download failed — will download on first transcription"

# ── Step 6: Health check ──
step "6" "Health check"

sleep 3
_HTTP="$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:${APP_PORT}/api/health" || echo "000")"
if [[ "$_HTTP" == "200" ]]; then
  ok "API is responding (HTTP ${_HTTP})"
else
  warn "API returned HTTP ${_HTTP} — check: docker compose logs backend"
fi

# ── Summary ──
echo -e "\n${GREEN}${BOLD}Deploy complete!${RESET}\n"
echo -e "  App:    ${CYAN}http://localhost:${APP_PORT}${RESET}"
echo -e "  Health: ${CYAN}http://localhost:${APP_PORT}/api/health${RESET}"
echo -e "  Logs:   ${CYAN}docker compose logs -f backend${RESET}"
echo ""
