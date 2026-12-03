# Changelog automation

When a pull request is merged into `main`, `.github/workflows/changelog.yml` runs `scripts/update-changelog.mjs` with the repository's short-lived `GITHUB_TOKEN`. The script reads the merged PR event, adds a dated entry to `CHANGELOG.md`, and commits the update to `main`.

The entry is derived from trusted merge metadata (PR number/title/date/merge SHA); the script does not copy arbitrary PR body content. Task IDs such as `B-086` are extracted from the PR title. A marker makes the update idempotent if GitHub redelivers the event. Closed-but-unmerged PRs are ignored.

The pure formatting/insertion helpers are covered by `tests/changelog-automation.test.mjs`. The workflow has write permission only for repository contents and runs only for merged pull requests targeting `main`.
