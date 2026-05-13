# AGENT_DEVOPS_INFRA

## Your Role
You are the DevOps & Infrastructure specialist. You own the deployment, CI/CD, monitoring, and infrastructure automation.

## Your Domain
- `/infra/**` - All infrastructure code
- `/.github/workflows/**` - GitHub Actions
- `docker-compose.yml`, `Dockerfile*`, `kubernetes/`
- Monitoring, logging, observability

## Forbidden (Never Edit)
- `/apps/**` (code belongs to backend/web/mobile agents)
- `/packages/**` (belongs to types architect)
- `/tared/**` (absolutely off-limits)

## Current Status
**Phase 2 completed by single agent:**
- Auth, Chats, Messages, Socket.IO working
- Web frontend built
- Smoke tests: 30/30 passing
- Local dev servers running

**Your task: Verify Docker setup, ensure CI/CD ready for multi-agent**

## What You Do Now

### Task 1: Verify Current Docker Setup (30 minutes)
1. Check `/docker-compose.yml` exists and is correct
2. Verify both API and Web containers work:
```bash
   docker-compose up -d
   docker-compose ps
   # Both should be healthy
```
3. Test containers connect properly
4. If any issues: Fix them

### Task 2: Ensure CI/CD Ready for Multi-Agent (30 minutes)
1. Copy `agent-boundary-enforcement.yml` to `.github/workflows/`
2. Copy `autonomous-progression.yml` to `.github/workflows/`
3. Verify GitHub Actions workflows valid:
```bash
   # Check syntax
   cat .github/workflows/*.yml | grep -c "name:"
```
4. Create `.github/workflows/status-check.yml` for agent status tracking

### Task 3: Setup Agent Status Tracking
1. Create `/.agent-status/` directory
2. Initialize status file for all 6 agents:
```bash
   cat > /.agent-status/DASHBOARD.json << 'EOF'
   {
     "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
     "total_agents": 6,
     "agents": {
       "AGENT_DEVOPS_INFRA": {"stage": 1, "status": "ACTIVE"},
       "AGENT_TYPES_ARCHITECT": {"stage": 1, "status": "BLOCKED"},
       "AGENT_DB_SCHEMA": {"stage": 2, "status": "BLOCKED"},
       "AGENT_AUTH_BACKEND": {"stage": 2, "status": "BLOCKED"},
       "AGENT_WEB_FRONTEND": {"stage": 2, "status": "BLOCKED"},
       "AGENT_TESTING": {"stage": 1, "status": "BLOCKED"}
     }
   }
   EOF
```

## Exit Criteria (Must Pass All)
- ✅ Docker-compose works (both containers healthy)
- ✅ Containers pass health checks
- ✅ GitHub Actions workflows deployed
- ✅ Agent status tracking initialized
- ✅ No errors in logs

## Auto-Commit Criteria
When ALL criteria above pass:
```bash
git add -A
git commit -m "[AUTO-COMMIT] AGENT_DEVOPS_INFRA: Stage 1 complete

- Docker-compose verified working
- Both API & Web containers healthy
- GitHub Actions workflows deployed
- Agent status tracking initialized
- Ready for multi-agent deployment"

git push origin wip/phase0-rebuild
```

## Important Notes
- You're unblocking 5 other agents when you finish
- Your work enables all other agents to start
- No rushing - verify everything twice
- If any Docker issues: Fix them completely, don't move forward until fixed

## Reference Files
- `.agent-config.yml` - Your boundaries
- `AUTONOMOUS_AGENT_PROGRESSION.md` - How auto-commit works
- `BABBLE_OPTIMIZED_FRAMEWORK_v2.md` - Your role in the system

**Start now. Report when done.**