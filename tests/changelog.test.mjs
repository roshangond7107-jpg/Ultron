import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  applyMergedPullRequestEvent,
  extractTaskIds,
  formatChangelogEntry,
  insertChangelogEntry
} from "../scripts/update-changelog.mjs";

test("extracts deduplicated task IDs and formats changelog entries", () => {
  assert.deepEqual(extractTaskIds("feat: add B-061 and b-061 plus A-042"), ["B-061", "A-042"]);
  const entry = formatChangelogEntry({
    prNumber: 233,
    title: "feat(study): add section-by-section document comparison (B-061)",
    mergedAt: "2026-12-06T07:50:00Z",
    mergeCommitSha: "d8f8081abcdef1234567890"
  });
  assert.equal(
    entry,
    "- 2026-12-06 — feat(study): add section-by-section document comparison (B-061) (#233, commit `d8f8081`, tasks: B-061)"
  );
});

test("inserts changelog entries idempotently and rejects malformed metadata", () => {
  const initial = "# Changelog\n\n## Merged Pull Requests\n\n- 2026-12-06 — Old (#1, commit `1111111`)\n";
  const entry = formatChangelogEntry({
    prNumber: 2,
    title: "fix: test",
    mergedAt: "2026-12-06T08:00:00Z",
    mergeCommitSha: "2222222abcdef"
  });

  const once = insertChangelogEntry(initial, entry, { prNumber: 2, mergeCommitSha: "2222222abcdef" });
  assert.equal(once.changed, true);
  assert.ok(once.content.indexOf(entry) < once.content.indexOf("Old (#1"));

  const twice = insertChangelogEntry(once.content, entry, { prNumber: 2, mergeCommitSha: "2222222abcdef" });
  assert.equal(twice.changed, false);

  assert.throws(() => formatChangelogEntry({ prNumber: 0, title: "x", mergedAt: "2026-12-06", mergeCommitSha: "abcdef1" }), /positive/);
  assert.throws(() => formatChangelogEntry({ prNumber: 1, title: "", mergedAt: "2026-12-06", mergeCommitSha: "abcdef1" }), /title/);
  assert.throws(() => formatChangelogEntry({ prNumber: 1, title: "x", mergedAt: "bad-date", mergeCommitSha: "abcdef1" }), /timestamp/);
  assert.throws(() => formatChangelogEntry({ prNumber: 1, title: "x", mergedAt: "2026-12-06", mergeCommitSha: "zzz" }), /SHA/);
});

test("ignores closed unmerged PR events and persists merged main PRs", async () => {
  const dir = await mkdtemp(join(tmpdir(), "oracle-changelog-"));
  const file = join(dir, "CHANGELOG.md");
  try {
    await writeFile(file, "# Changelog\n\n## Merged Pull Requests\n", "utf8");
    const closed = await applyMergedPullRequestEvent(
      { pull_request: { merged: false, number: 99, base: { ref: "main" } } },
      { changelogPath: file }
    );
    assert.equal(closed.updated, false);

    const merged = await applyMergedPullRequestEvent(
      {
        pull_request: {
          merged: true,
          number: 240,
          title: "feat: sample (B-102)",
          merged_at: "2026-12-06T09:00:00Z",
          merge_commit_sha: "abc1234deadbeef",
          base: { ref: "main" }
        }
      },
      { changelogPath: file }
    );
    assert.equal(merged.updated, true);
    const saved = await readFile(file, "utf8");
    assert.match(saved, /\(#240, commit `abc1234`, tasks: B-102\)/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
