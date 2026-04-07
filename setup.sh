#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════
#  VoxScribe — Local development setup
#  Tested on: Ubuntu 24.04 LTS
# ═══════════════════════════════════════════════════════════════════
set -euo pipefail

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; RESET='\033[0m'

ok()   { echo -e "  ${GREEN}✓${RESET}  ${1}"; }
warn() { echo -e "  ${YELLOW}⚠${RESET}  ${1}"; }
info() { echo -e "  ${CYAN}→${RESET}  ${1}"; }
die()  { echo -e "  ${RED}✗${RESET}  ${1}" >&2; exit 1; }

echo -e "\n${BOLD}VoxScribe — Development Setup${RESET}\n"

# ── Check Python ──
command -v python3 &>/dev/null || die "python3 not found. Install Python 3.10+"
PYTHON_VERSION=$(python3 -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')")
info "Python ${PYTHON_VERSION}"

# ── Check Node ──
command -v node &>/dev/null || die "node not found. Install Node.js 18+"
NODE_VERSION=$(node --version)
info "Node ${NODE_VERSION}"

# ── Check ffmpeg ──
if ! command -v ffmpeg &>/dev/null; then
  warn "ffmpeg not found — installing"
  sudo apt-get install -y ffmpeg
fi
ok "ffmpeg available"

# ── Backend setup ──
echo -e "\n${BOLD}Setting up backend...${RESET}"

cd backend

if [ ! -d ".venv" ]; then
  info "Creating virtual environment"
  python3 -m venv .venv
fi

source .venv/bin/activate

info "Installing PyTorch with CUDA support..."
pip install torch torchaudio --index-url https://download.pytorch.org/whl/cu124 --quiet

info "Installing remaining Python dependencies (this may take a while)..."
pip install -e ".[dev]" --quiet
ok "Backend dependencies installed"

# ── Check CUDA ──
python3 -c "import torch; print(f'  CUDA: {torch.cuda.is_available()}, Device: {torch.cuda.get_device_name(0) if torch.cuda.is_available() else \"CPU\"}')" 2>/dev/null || warn "Could not detect CUDA"

cd ..

# ── Frontend setup ──
echo -e "\n${BOLD}Setting up frontend...${RESET}"

cd frontend
info "Installing Node.js dependencies"
npm install --silent
ok "Frontend dependencies installed"
cd ..

# ── .env ──
if [ ! -f .env ]; then
  cp .env.example .env
  ok "Created .env from .env.example"
else
  ok ".env already exists"
fi

# ── Summary ──
echo -e "\n${GREEN}${BOLD}Setup complete!${RESET}\n"
echo -e "  Start backend:   ${CYAN}cd backend && source .venv/bin/activate && uvicorn app.main:app --reload --port 8000${RESET}"
echo -e "  Start frontend:  ${CYAN}cd frontend && npm run dev${RESET}"
echo -e "  Or use Docker:   ${CYAN}docker compose --profile dev up -d${RESET}"
echo ""
