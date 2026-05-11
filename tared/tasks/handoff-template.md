# Tared Agent Handoff Template

Use this template at the end of every agent task.

## Goal

Provide a consistent handoff that lets the Master Architect, QA Agent, and next owner understand exactly what changed and what remains risky.

## Exact Scope

Applies to every Tared agent task and bonus task.

## Assigned Agents

All Tared agents.

## Expected Files/Modules

List only the files/modules actually touched.

## Handoff

### Files Changed

- `path/to/file`

### Commands Run

- `command` - result summary.

### Checks Passed/Failed

- Passed:
- Failed:
- Not run:

### Commit

- Commit created: yes/no.
- Commit hash: `hash-or-none`.

### Security/E2EE Review

- Required: yes/no.
- Reviewer:
- Result:
- Notes:

### Manual QA

- Performed:
- Result:
- Gaps:

### Risks/Limitations

- Risk or limitation.

### Next Recommended Task

- Specific next task.

## Acceptance Criteria

- Files changed are listed.
- Commands and results are listed.
- Checks are clearly passed, failed, or not run.
- Commit status is explicit.
- Risks and next task are specific.

## Required Checks/Commands

- `git status` before final handoff.

## Manual QA

Manual QA is required when behavior or UI changed. Documentation-only tasks require document review.

## Security Review Requirements

Security/E2EE review is required for auth, devices, keys, media, realtime, calls, privacy, or encryption.

## What Not To Do

- Do not omit failed checks.
- Do not say changes are committed unless a commit exists.
- Do not hide out-of-scope changes.
- Do not claim full production E2EE in alpha.

## Early-Completion / Bonus-Task Rule

Agents may request bonus work only after the handoff proves acceptance criteria, checks, QA, security review if needed, and commit requirements are satisfied.

## Commit Policy

Commit policy follows `tared/AGENTS.md`: commit only when the task is complete, checks pass, `git status` has run, diff is scoped, contract changes are approved, security review is complete if required, and the commit message is specific.

