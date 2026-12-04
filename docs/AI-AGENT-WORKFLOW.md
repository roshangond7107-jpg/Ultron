# ORACLE — Provider-Neutral AI Development Workflow

**Status:** Proposed optional coding-assistant workflow
**Applies to:** Repository development only; this does not add AI providers to the ORACLE runtime.

## Decision

ORACLE must not depend on Codex, or on any single coding assistant, to continue development. Coding agents are replaceable tools. The repository, task backlog, tests, handoff notes, and Git history remain the source of truth.

Codex is no longer a required development tool. Existing Codex-authored commits, pull requests, and historical handoff entries are retained as project history; do not rewrite or delete them merely to change the current workflow.

## Project ownership and optional assistant roster

**Primary developer:** ChatGPT in the current ORACLE project conversation, by the owner's instruction on 2026-12-04. ChatGPT owns roadmap decisions, task selection, integration and release coordination. OpenCode and CLI assistants are optional implementation/review tools; they do not replace the primary developer.

| Role | Tool | Use |
| --- | --- | --- |
| Optional coding workspace | OpenCode | A local project-aware interface for implementation, provider switching, and specialist subagents when useful |
| Free hosted model option | OpenCode Zen free models, when listed as Free | Try first; availability, model IDs, and limits can change. Select only models explicitly marked Free |
| API-connected model | Google AI Studio Gemini API free tier, if the account dashboard currently shows free quota | Connect directly in OpenCode with a Gemini API key; never route personal Gemini CLI OAuth through a third-party plugin |
| Separate CLI assistant | Antigravity CLI (`agy`), only if the user's account exposes a useful model | Use as an independent second worker on a separate branch/worktree; the current account may expose only Hydrogen, so this is optional rather than a dependency |
| Local fallback | Ollama | Optional only after measuring laptop performance; local inference is not assumed to be fast on low-end hardware |

**Connection preference: both.** Use OpenCode's native provider/API connections for model selection and use a separately installed CLI assistant only for isolated tasks. A CLI login is not automatically an OpenCode provider. Never assume two tools share context, credentials, sessions, or file changes.

**Free-only rule:** OpenCode itself is free/open source, but hosted inference is not automatically free. Do not add a card, enable billing, use pay-as-you-go, or select a paid model. Check the provider's current price/quota screen before each new provider is enabled. If no clearly free model is available, stop and wait rather than silently falling back to paid usage.

Google CLI status is easy to confuse: the current Gemini CLI project README distinguishes the enterprise-oriented `gemini` CLI from Antigravity CLI for personal/free and Google AI plan users. Do not use unofficial OAuth bridge plugins to make Gemini CLI credentials work inside OpenCode; Google's own FAQ warns against third-party use of Gemini CLI OAuth. Use a supported API key connection for OpenCode instead.

Official references:
- OpenCode: https://opencode.ai/docs
- OpenCode providers: https://opencode.ai/docs/providers
- OpenCode agents: https://opencode.ai/docs/agents
- Antigravity CLI / Google tooling: https://github.com/google-gemini/gemini-cli
- Google Gemini CLI FAQ: https://github.com/google-gemini/gemini-cli/blob/main/docs/resources/faq.md
- Google AI Studio: https://aistudio.google.com/

## Working rules

1. **One writer per branch.** Only one coding agent may edit a given working tree/branch at a time.
2. **Parallel work only when isolated.** Independent tasks may use separate branches or worktrees. Never have two agents concurrently edit the same files.
3. **Task-sized changes.** Take one backlog item or one clearly bounded subtask at a time. Do not ask an agent to implement the entire backlog in one pass.
4. **Read before editing.** Every agent must read AGENTS.md, docs/MASTER-BRIEF-v2.0.md, docs/OWNERSHIP.md, docs/BACKLOG.md, docs/STATUS.md, and relevant handoff entries before changing code.
5. **Preserve ownership boundaries.** Do not edit files owned by another lane without an explicit handoff.
6. **Protect existing work.** Start from the latest main, inspect the diff, and never reset, force-push, delete branches, or overwrite another agent's work.
7. **Verify before proposing a merge.** Run npm test, relevant focused tests, and applicable browser/cache checks. Report commands and actual results; never claim a test passed unless it ran.
8. **Review independently.** A second assistant may inspect the diff and test evidence, but must not modify the implementation branch. Fix review findings in a separate, clearly reported commit.
9. **Human approval remains required.** Open a pull request and wait for the repository owner to review and merge it. Agents must not bypass branch protection.
10. **Keep handoff portable.** Record task ID, branch, files changed, tests run, results, remaining risks, and exact next action in docs/HANDOFF.md.

## Suggested task cycle

1. The primary developer selects the next unblocked item from docs/BACKLOG.md.
2. If a coding assistant is delegated, it reads project instructions and relevant source/tests.
3. The agent uses a dedicated task branch and implements only that task.
4. The agent runs tests and reports exact output.
5. A different assistant reviews the diff and checks for regressions or scope creep.
6. The owner reviews the pull request and decides whether to merge.
7. Update docs/STATUS.md, docs/BACKLOG.md, and docs/HANDOFF.md only when the corresponding state actually changes.

## Security and cost controls

- Never put provider API keys in browser code, source control, screenshots, prompts, or handoff logs.
- Keep secrets in local environment variables or an approved secret manager; commit only safe .env.example placeholders.
- Start with read-only repository inspection. Grant write access only for a specific task.
- Require approval before destructive commands, deployments, permission changes, or external communications.
- Do not let agents silently install dependencies, change lockfiles, or introduce paid services without documenting the reason and asking the owner.
- Avoid running several token-heavy agents on the same task; parallelism can consume quotas faster and create conflicting edits.
- The ORACLE application must remain provider-neutral. Development-agent credentials and configurations must never become runtime credentials.

## Current project context

The main branch already has a provider-neutral AI adapter and an optional same-origin AI gateway. This document changes the development workflow, not the ORACLE product's runtime model routing. Runtime provider integration must be designed and reviewed as a separate backlog task.

The current backlog and ownership map remain authoritative. Do not mark any feature complete merely because an assistant generated code or opened a pull request.