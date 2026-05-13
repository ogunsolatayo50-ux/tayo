## Agent / Author

**Agent ID:** <!-- e.g. AGENT_AUTH_BACKEND, AGENT_WEB_FRONTEND, AGENT_DEVOPS_INFRA -->
**Stage:** <!-- e.g. Stage 1, Stage 2 -->

---

## Summary

<!-- 1-3 bullet points describing what changed and why -->

-
-
-

## Files changed

<!-- List the main files touched. CI will verify ownership via CODEOWNERS. -->

| File / directory | Purpose of change |
|---|---|
| | |

## Verification

<!-- Check every box that applies to this PR -->

- [ ] `node apps/api/test/full-smoke.js` → **30/30 passing**
- [ ] `npm run build --workspace=apps/api` succeeds
- [ ] `npm run build --workspace=apps/web` succeeds
- [ ] No files in `/tared/**` were touched
- [ ] No files outside my agent's domain were modified
- [ ] `.agent-status/AGENTS.json` updated if this PR unblocks downstream agents

## Breaking changes

<!-- Describe any API, schema, or contract changes that affect other agents -->

None / _describe here_

## Dependencies on other agents

<!-- List any contracts or types this PR relies on from other agents -->

None / _describe here_

## Notes for downstream agents

<!-- Anything AGENT_WEB_FRONTEND, AGENT_TESTING, etc. need to know -->

None / _describe here_
