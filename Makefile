# Babble — Developer Makefile
# Owned by AGENT_DEVOPS_INFRA
#
# Usage:
#   make help         — list all targets
#   make up           — start infra services
#   make dev          — start infra + run API and Web in background
#   make smoke        — run full smoke tests
#   make build        — compile API and Web
#   make clean        — stop and wipe local Docker volumes

.PHONY: help up down dev dev-api dev-web build build-api build-web \
        smoke reset-db logs ps docker-build clean

# ── Colours ───────────────────────────────────────────────────────────────────
BOLD  := $(shell tput bold   2>/dev/null || echo "")
RESET := $(shell tput sgr0   2>/dev/null || echo "")
GREEN := $(shell tput setaf 2 2>/dev/null || echo "")
CYAN  := $(shell tput setaf 6 2>/dev/null || echo "")

# ── Config ────────────────────────────────────────────────────────────────────
API_DIST := apps/api/dist/main.js
API_PORT := 3001
WEB_PORT := 3000

# ── Help ──────────────────────────────────────────────────────────────────────
help:
	@echo "$(BOLD)Babble developer commands$(RESET)"
	@echo ""
	@echo "  $(CYAN)Infrastructure$(RESET)"
	@echo "    make up           Start postgres, redis, elasticsearch"
	@echo "    make down         Stop all Docker services"
	@echo "    make ps           Show running containers"
	@echo "    make logs         Tail Docker service logs"
	@echo "    make reset-db     Wipe and recreate the babble dev database"
	@echo ""
	@echo "  $(CYAN)Application$(RESET)"
	@echo "    make dev          Start infra + API + Web (background)"
	@echo "    make dev-api      Run API in foreground (needs infra running)"
	@echo "    make dev-web      Run Web in foreground (needs API running)"
	@echo ""
	@echo "  $(CYAN)Build$(RESET)"
	@echo "    make build        Compile API and Web"
	@echo "    make build-api    Compile API only"
	@echo "    make build-web    Compile Web only"
	@echo "    make docker-build Build Docker images locally"
	@echo ""
	@echo "  $(CYAN)Quality$(RESET)"
	@echo "    make smoke        Run full e2e smoke test (API must be running)"
	@echo ""
	@echo "  $(CYAN)Database$(RESET)"
	@echo "    make backup       pg_dump → ./backups/ (auto-rotates, keeps 7)"
	@echo "    make restore FILE=./backups/babble_xxx.sql.gz"
	@echo ""
	@echo "  $(CYAN)Setup$(RESET)"
	@echo "    make hooks        Install pre-commit and commit-msg git hooks"
	@echo ""
	@echo "  $(CYAN)Cleanup$(RESET)"
	@echo "    make clean        Stop containers and delete all Docker volumes"

# ── Infrastructure ────────────────────────────────────────────────────────────
up:
	@echo "$(GREEN)Starting infrastructure services...$(RESET)"
	docker-compose up -d postgres redis elasticsearch
	@echo "$(GREEN)Waiting for postgres...$(RESET)"
	@./infra/scripts/wait-for-db.sh 60 || exit 1
	@echo "$(GREEN)Infrastructure ready$(RESET)"

down:
	docker-compose down

ps:
	docker-compose ps

logs:
	docker-compose logs -f --tail=100 postgres redis elasticsearch

reset-db: down
	@echo "$(GREEN)Removing postgres volume...$(RESET)"
	docker volume rm babble_postgres_data 2>/dev/null || true
	$(MAKE) up
	@echo "$(GREEN)Database reset. Restart the API to run migrations.$(RESET)"

# ── Build ─────────────────────────────────────────────────────────────────────
build-api:
	@echo "$(GREEN)Building API...$(RESET)"
	npm run build --workspace=apps/api

build-web:
	@echo "$(GREEN)Building Web...$(RESET)"
	npm run build --workspace=apps/web

build: build-api build-web
	@echo "$(GREEN)All builds complete$(RESET)"

docker-build:
	@echo "$(GREEN)Building Docker images...$(RESET)"
	docker build -f apps/api/Dockerfile -t babble-api:local . &
	docker build -f apps/web/Dockerfile -t babble-web:local . &
	wait
	@echo "$(GREEN)Docker images built$(RESET)"

# ── Dev servers ───────────────────────────────────────────────────────────────
dev-api: $(API_DIST)
	@echo "$(GREEN)Starting API on port $(API_PORT)...$(RESET)"
	node $(API_DIST)

dev-web:
	@echo "$(GREEN)Starting Web dev server on port $(WEB_PORT)...$(RESET)"
	npm run dev --workspace=apps/web

dev: up build
	@echo "$(GREEN)Starting API and Web in background...$(RESET)"
	node $(API_DIST) &
	npm run dev --workspace=apps/web &
	@echo ""
	@echo "$(BOLD)Services running:$(RESET)"
	@echo "  API  → http://localhost:$(API_PORT)"
	@echo "  Web  → http://localhost:$(WEB_PORT)"
	@echo ""
	@echo "Press Ctrl+C to stop, or run: make down"

$(API_DIST): $(wildcard apps/api/src/**/*.ts)
	$(MAKE) build-api

# ── Quality ───────────────────────────────────────────────────────────────────
smoke:
	@echo "$(GREEN)Running smoke tests...$(RESET)"
	@./infra/scripts/smoke-check.sh

# ── Database backup / restore ─────────────────────────────────────────────────
backup:
	@echo "$(GREEN)Backing up database...$(RESET)"
	@./infra/scripts/backup-db.sh ./backups

restore:
	@echo "$(GREEN)Restoring database...$(RESET)"
	@test -n "$(FILE)" || (echo "Usage: make restore FILE=./backups/babble_xxx.sql.gz" && exit 1)
	@./infra/scripts/restore-db.sh $(FILE)

# ── Hooks setup ───────────────────────────────────────────────────────────────
hooks:
	@echo "$(GREEN)Installing git hooks...$(RESET)"
	@./infra/scripts/setup-hooks.sh

# ── Cleanup ───────────────────────────────────────────────────────────────────
clean:
	@echo "$(GREEN)Stopping services and removing volumes...$(RESET)"
	docker-compose down -v
	@echo "$(GREEN)Clean complete$(RESET)"
