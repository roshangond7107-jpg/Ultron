import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TASK_ID_PATTERN = /\b(?:[AB]-\d{3}|S-\d{2})\b/gi;
const SECTION_HEADING = "## Merged Pull Requests";

export function extractTaskIds(title) {
  const matches = String(title ?? "").match(TASK_ID_PATTERN) || [];
  return [...new Set(matches.map(id => id.toUpperCase()))];
}

export function formatChangelogEntry({ prNumber, title, mergedAt, mergeCommitSha }) {
  const num = Number(prNumber);
  if (!Number.isSafeInteger(num) || num <= 0) {
    throw new TypeError("A positive pull request number is required.");
  }
  const cleanTitle = String(title ?? "").replace(/\s+/g, " ").trim();
  if (!cleanTitle) {
    throw new TypeError("A pull request title is required.");
  }
  const dateObj = new Date(mergedAt || Date.now());
  if (Number.isNaN(dateObj.getTime())) {
    throw new TypeError("A valid merge timestamp is required.");
  }
  const date = dateObj.toISOString().slice(0, 10);
  const sha = String(mergeCommitSha ?? "").trim().slice(0, 7);
  if (!/^[0-9a-f]{7}$/i.test(sha)) {
    throw new TypeError("A valid merge commit SHA is required.");
  }
  const tasks = extractTaskIds(cleanTitle);
  const taskSuffix = tasks.length ? `, tasks: ${tasks.join(", ")}` : "";
  return `- ${date} — ${cleanTitle} (#${num}, commit \`${sha.toLowerCase()}\`${taskSuffix})`;
}

export function insertChangelogEntry(markdown, entry, { prNumber, mergeCommitSha } = {}) {
  const current = String(markdown ?? "").replaceAll("\r\n", "\n");
  const shortSha = String(mergeCommitSha ?? "").trim().slice(0, 7).toLowerCase();
  if (current.includes(entry)) return { changed: false, content: current };
  if (prNumber && new RegExp(`\\(#${Number(prNumber)},\\s+commit\\b`).test(current)) {
    return { changed: false, content: current };
  }
  if (shortSha && current.includes(`commit \`${shortSha}\``)) {
    return { changed: false, content: current };
  }

  const headerIndex = current.indexOf(SECTION_HEADING);
  if (headerIndex === -1) {
    const base = current.trimEnd();
    const prefix = base ? base + "\n\n" : "# Changelog\n\n";
    return { changed: true, content: `${prefix}${SECTION_HEADING}\n\n${entry}\n` };
  }

  const afterHeader = headerIndex + SECTION_HEADING.length;
  const before = current.slice(0, afterHeader);
  const rest = current.slice(afterHeader).replace(/^\n+/, "");
  return {
    changed: true,
    content: `${before}\n\n${entry}\n${rest}`
  };
}

export async function applyMergedPullRequestEvent(event, { changelogPath = resolve("CHANGELOG.md") } = {}) {
  const pr = event?.pull_request;
  if (!pr || !pr.merged || pr.base?.ref !== "main") {
    return { updated: false, reason: "ignored" };
  }
  const entry = formatChangelogEntry({
    prNumber: pr.number,
    title: pr.title,
    mergedAt: pr.merged_at,
    mergeCommitSha: pr.merge_commit_sha
  });
  const existing = await readFile(changelogPath, "utf8").catch(() => "# Changelog\n\n## Merged Pull Requests\n");
  const result = insertChangelogEntry(existing, entry, {
    prNumber: pr.number,
    mergeCommitSha: pr.merge_commit_sha
  });
  if (!result.changed) {
    return { updated: false, reason: "duplicate", entry };
  }
  await writeFile(changelogPath, result.content, "utf8");
  return { updated: true, reason: "inserted", entry };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) {
    process.stderr.write("GITHUB_EVENT_PATH is required when running update-changelog.mjs.\n");
    process.exitCode = 1;
  } else {
    const event = JSON.parse(await readFile(eventPath, "utf8"));
    const outcome = await applyMergedPullRequestEvent(event);
    process.stdout.write(`Changelog ${outcome.updated ? "updated" : "unchanged"} (${outcome.reason}).\n`);
  }
}
