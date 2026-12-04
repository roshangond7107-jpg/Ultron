# ORACLE / ULTRON — Automated Development Workflow

## Goal

Make development as automated, fast, accurate and repeatable as practical while preserving the working application. The workflow should reduce repetitive manual work, catch defects early, and keep a human approval point for risky or release-affecting actions.

## Current project baseline (verified)

- The active repository is `roshangond7107-jpg/Ultron`.
- Active development branch: `phase-4-9/mega-build`.
- Keep `main` unchanged until Phase 10 browser/device validation and review are complete.
- The current app is a browser-based PWA with a Node.js server and JavaScript ES modules.
- Current package scripts: `npm test` (Node's built-in test runner) and `npm start`.
- The current implementation is not a Python/FastAPI or TypeScript application. Do not migrate languages or frameworks merely for novelty.
- GitHub Actions already runs the Node test suite; retain and extend the existing CI rather than creating duplicate pipelines.

## Standard change pipeline

1. **Capture the task** — turn each request into a small, testable task with acceptance criteria, affected modules, risks and dependencies.
2. **Inspect before editing** — read the relevant source, tests, project conventions and current branch diff. Preserve working behavior and existing interfaces.
3. **Plan and split** — divide work into small modules. Parallelize only tasks that are genuinely independent; assign shared files and integration points to one owner to avoid conflicting edits.
4. **Implement on a development branch** — use focused changes and meaningful commits. Never work directly on `main` while the current release gate is active.
5. **Run checks locally or in the coding environment** — at minimum run `npm test`; add syntax, lint, type, build or targeted checks only when those tools/scripts exist or are deliberately introduced.
6. **Use GitHub Actions as the repeatable gate** — require CI checks to pass before a change is considered ready. Expand CI incrementally with linting, build checks, dependency/security checks and browser end-to-end tests when the project has the corresponding configuration.
7. **Debug from evidence** — inspect failing logs and reproduce the failure. Make the smallest targeted fix, then rerun the relevant test and the full suite. Do not hide failures or mark unrun checks as passed.
8. **Review the diff** — check correctness, regressions, secrets, permissions, privacy, accessibility and mobile behavior. Update docs when behavior or setup changes.
9. **Prepare a pull request** — summarize what changed, why, tests actually run, known limitations and rollback approach.
10. **Human release approval** — do not merge to `main`, deploy, change account permissions, expose services, or perform destructive actions without the project owner's approval.

## Automation responsibilities

- **ChatGPT (current project conversation):** primary developer and coordinator for roadmap, implementation, integration and reporting.
- **ChatGPT (current project conversation):** primary developer and coordinator for roadmap, implementation, integration and reporting.
- **OpenCode:** optional provider-neutral local coding workspace for isolated tasks; use a free model, task-specific agents, and explicit permission prompts when it is available.
- **Separate CLI assistants:** optional independent workers for isolated tasks only; each receives a written handoff and its own branch/worktree. Never run two writers on the same files.
- **Independent reviewer:** a read-only agent checks the diff, behavior tests, secrets, regressions, and task scope; it must not edit the implementation branch.
- **Provider access:** connect API providers through OpenCode's supported `/connect` flow and launch CLI assistants separately. Do not assume CLI OAuth credentials can be reused by third-party tools. No paid model, API, subscription, or billing fallback without owner approval.
- **Setup guide:** follow `docs/OPENCODE-MULTI-AI.md`; the current development roster is recorded in `docs/AI-AGENT-WORKFLOW.md`.
- **GitHub:** source control, branches, commits, pull requests and review history.
- **GitHub Actions:** automatically run tests and future quality gates on pushes and pull requests.
- **Test suite:** protect existing behavior and verify new features; prefer deterministic tests for core logic and API boundaries.
- **Documentation:** keep README, setup instructions, architecture notes and phase status aligned with the actual code.
- **Diagnostics:** use structured, privacy-conscious logs and health checks; never log API keys, tokens or private user content.
- **Recovery:** keep changes small and revertable; use branch/commit rollback rather than risky automatic rewrites.

## Accuracy and safety rules

- Verify the repository, branch and file contents before changing anything.
- Do not claim a feature, test, build, deployment or integration exists unless it has been verified.
- Do not commit secrets, API keys, credentials, private environment files or personal data. Keep provider credentials server-side.
- Treat model output, retrieved memory and external tool results as untrusted input; validate inputs and constrain tools to explicit allow-lists.
- Keep user approval for consequential actions and all releases.
- Prefer small, reversible changes over large blind rewrites.
- Avoid duplicate frameworks, agents and CI workflows that add complexity without measurable value.

## Current implementation vs. future enhancements

**Use now:** JavaScript ES modules, Node.js server, existing `npm test`, existing GitHub Actions, development branches and pull-request review.

**Add when justified:** formatting/lint checks, coverage reporting, dependency/security scanning, browser automation (for example Playwright), release automation and deployment workflows. Introduce each with a clear acceptance criterion and keep secrets in GitHub/hosting secret stores.

**Do not add by default:** Python/FastAPI, TypeScript, C++, Rust, Flutter, PostgreSQL or a task queue solely because they are available. Consider them only when a concrete requirement justifies the added runtime, migration and maintenance cost. Preserve the current stack unless a measured limitation requires a change.

## Definition of done

A task is complete only when:
- acceptance criteria are met;
- relevant automated tests pass and the exact checks are reported;
- the diff is reviewed for regressions and secrets;
- documentation and phase status are updated where needed;
- the work is committed to the intended development branch;
- merge/deployment remains pending until required human approval.
