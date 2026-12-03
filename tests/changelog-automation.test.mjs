import test from "node:test";
import assert from "node:assert/strict";
import { formatMergedPullRequestEntry, insertMergedPullRequest } from "../scripts/update-changelog.mjs";

const pr={number:142,title:"feat(B-086): add YouTube search command",merged_at:"2026-12-03T12:30:00Z",merge_commit_sha:"abcdef1234567890"};
test("formats a dated changelog entry with task ID and merge commit",()=>{
 const entry=formatMergedPullRequestEntry(pr);
 assert.match(entry,/PR #142/);assert.match(entry,/2026-12-03/);assert.match(entry,/B-086/);assert.match(entry,/abcdef1234567890/);
});
test("inserts newest merged PR after the changelog heading",()=>{
 const result=insertMergedPullRequest("# Changelog\n\nEarlier entry\n",pr);
 assert.equal(result.changed,true);assert.ok(result.content.indexOf("PR #142")<result.content.indexOf("Earlier entry"));
});
test("is idempotent when the merge webhook is delivered twice",()=>{
 const first=insertMergedPullRequest("# Changelog\n\n",pr),second=insertMergedPullRequest(first.content,pr);
 assert.equal(second.changed,false);assert.equal(second.content,first.content);
});
test("rejects missing PR numbers and invalid merge dates",()=>{
 assert.throws(()=>formatMergedPullRequestEntry({title:"No number",merged_at:pr.merged_at}),/pull request number/);
 assert.throws(()=>formatMergedPullRequestEntry({...pr,merged_at:"not-a-date"}),/merged timestamp/);
});
