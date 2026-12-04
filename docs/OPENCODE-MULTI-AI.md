# ORACLE — Optional OpenCode multi-AI setup

**Purpose:** configure an optional free-first coding workspace for ORACLE. ChatGPT is the project's primary developer and coordinator by the owner's current instruction; OpenCode is an optional local tool for isolated implementation tasks. This is not ORACLE's in-app model router and does not add provider credentials to the application.

## Architecture

```text
Developer
   |
   v
OpenCode (primary coordinator / coding workspace)
   |-- Plan agent (read-only)
   |-- Reviewer agent (read-only)
   |-- Build agent (one writer for the assigned branch)
   |
   |-- Native API providers: connect only models shown as Free
   |      |-- OpenCode Zen free models (when available)
   |      |-- Google Gemini API via AI Studio key (only while free quota is available)
   |
   |-- Separate CLI worker (optional)
          |-- Antigravity CLI, if the account exposes a suitable model
          |-- independent branch/worktree; no shared live session assumed

GitHub main <- reviewed pull requests <- isolated task branches
```

OpenCode is an optional coding workspace, not the project owner or a magic bridge that makes every CLI login an API provider. ChatGPT coordinates project scope and integration. API connections are configured inside OpenCode. CLI assistants run as separate processes and must receive a task brief explicitly.

## 1. Install OpenCode on Windows

Install Node.js 20 LTS or newer, then open PowerShell:

```powershell
npm install -g @opencode/cli
opencode --version
```

Open the repository folder and start it:

```powershell
cd path\to\Ultron
opencode
```

If the published install command changes, follow the current official installation page: https://opencode.ai/docs

## 2. Connect free models (API route)

Inside OpenCode:

1. Run `/connect`.
2. Select a provider that you can use without billing.
3. Complete its official authentication flow.
4. Run `/models`.
5. Choose only a model explicitly shown as Free or covered by an active free quota.
6. Confirm the provider's billing page shows no paid usage path enabled.

For Google, use the supported Gemini API key route from Google AI Studio if a free quota is available to the account. Store the key in OpenCode's credential store or a local environment variable; never commit it. Do not paste keys into chat, repository files, issue comments, screenshots, or prompts.

Do not install unofficial plugins that reuse Gemini CLI OAuth inside OpenCode. Google's Gemini CLI FAQ warns against third-party use of that OAuth flow. The `gemini` CLI and Antigravity CLI are distinct products with different account eligibility; the current Gemini CLI README directs personal/free users toward Antigravity CLI and describes Gemini CLI as enterprise-oriented.

References:
- Providers and connection flow: https://opencode.ai/docs/providers
- Google Gemini CLI FAQ: https://github.com/google-gemini/gemini-cli/blob/main/docs/resources/faq.md
- Google Gemini CLI current status: https://github.com/google-gemini/gemini-cli

## 3. Use CLI assistants as a separate worker (CLI route)

If Antigravity CLI (`agy`) is installed and the signed-in account offers a model suitable for coding, it can be used for a separate task. If the account exposes only Hydrogen, keep it optional and do not make ORACLE development depend on it.

Rules:
- Give the CLI worker a written task brief and the relevant repository instructions.
- Assign it a separate branch or worktree.
- Never let OpenCode and another CLI agent edit the same branch/worktree at the same time.
- Ask the CLI worker to report exact files, commands, test output, and commit SHA.
- Have OpenCode (or another independent reviewer) inspect the diff without editing it.
- Merge only through the existing human-approved PR and CI process.

A CLI process does not automatically share OpenCode's chat history, provider credentials, model selection, or subagent state.

## 4. Use the included read-only specialist agents

This repository includes:
- `.opencode/agents/planner.md` — inspect and plan; no file edits or shell execution.
- `.opencode/agents/reviewer.md` — review diffs and tests; no file edits or shell execution.

OpenCode discovers project agents from `.opencode/agents/`. Select them through the OpenCode agent picker or ask the primary agent to use the named subagent. The reviewer must remain read-only.

## 5. ORACLE task workflow

1. Start from the latest `main`; read `AGENTS.md`, `docs/MASTER-BRIEF-v2.0.md`, `docs/OWNERSHIP.md`, `docs/BACKLOG.md`, `docs/STATUS.md`, and `docs/HANDOFF.md`.
2. If using OpenCode, ask its planner to identify the assigned task's dependencies and acceptance criteria.
3. Create one task branch. Assign exactly one implementation agent as writer.
4. Keep edits small and add behavior tests.
5. Run `npm test`, `npm run sw:cache:check`, and the relevant browser checks when applicable.
6. Ask the read-only reviewer to inspect the diff and evidence.
7. Open a draft PR if work is incomplete; request owner review when ready.
8. Do not merge, deploy, delete branches, or alter permissions without explicit owner approval.

Suggested initial prompt:

```text
Read AGENTS.md and the project documents listed there. Inspect the current main branch and open PR inventory. Do not edit yet. Identify the next unblocked task, its dependencies, ownership boundaries, acceptance criteria, and exact tests. Keep all provider usage free; do not enable billing or paid models.
```

## 6. Cost, privacy, and device constraints

- Free model availability and quotas can change. Check the provider's current UI before each session.
- OpenCode's free client does not mean every model/API call is free.
- Never enable pay-as-you-go, automatic top-ups, subscriptions, or paid fallbacks.
- Never store provider credentials in this repository. Use the tool's credential store or local environment variables.
- Do not send private user files or secrets to hosted models unless the owner explicitly approves that provider and data transfer.
- Ollama is optional. Local inference may be too slow on a low-end laptop; benchmark a small model before adopting it.
- Keep ORACLE runtime provider credentials separate from developer-tool credentials.

## 7. What this does not change

This setup does not:
- add Gemini, Claude, Grok, or other providers to ORACLE's runtime;
- make the app's AI gateway active by default;
- implement automatic multi-model routing in the ORACLE product;
- guarantee that free models remain available;
- authorize parallel writes to shared files or automatic PR merges.

Runtime provider adapters, fallback, routing, and spend caps remain separate A-lane backlog work.
