# Tared Bonus Task Queue

## Goal

Define what agents may do after finishing assigned work early without destabilizing the 4-day alpha.

## Exact Scope

Bonus tasks are allowed only after acceptance criteria pass, required checks pass, QA review is complete, Security/E2EE review is complete where needed, changes are committed, and the Master Architect approves the next task.

## Assigned Agents

Any Tared agent may request bonus work. The Master Architect approves or rejects the request.

## Expected Files/Modules

Only files inside the requesting agent's approved ownership boundary.

## Acceptance Criteria

- The original assigned task is complete.
- Checks passed.
- QA review is complete.
- Security/E2EE review is complete if needed.
- Existing changes are committed.
- Master Architect approved the bonus task.

## Required Checks/Commands

- `git status`
- The same checks required by the original assigned task.
- Additional checks specific to the approved bonus task.

## Manual QA

Manual QA must match the touched behavior. If no behavior changed, manual QA may be a document review.

## Security Review Requirements

Security/E2EE review is required for any bonus work touching auth, devices, keys, media, realtime, calls, privacy, or encryption.

## What Not To Do

- Do not start deferred features without explicit approval.
- Do not cross ownership boundaries.
- Do not modify source-of-truth contracts without Master Architect approval.
- Do not modify Babble v1 app code.
- Do not run network, deployment, package installation, or destructive commands unless approved.

## Bonus Priority Order

1. Fix blockers.
2. Improve reliability.
3. Add tests.
4. Improve UX polish.
5. Start next-day foundation work.
6. Add deferred features only with explicit approval.

## Early-Completion / Bonus-Task Rule

This file is the rule. When in doubt, stop and ask the Master Architect.

## Commit Policy

Commit bonus work only after checks pass, `git status` has run, the diff is inside approved scope, contract changes are approved, security review is complete if required, and the commit message is specific.

