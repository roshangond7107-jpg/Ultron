import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

function safeTitle(value){
 return String(value??"Untitled merged change").replace(/[\r\n]+/g," ").replace(/[<>]/g,"").replace(/\|/g,"\\|").trim().slice(0,160)||"Untitled merged change";
}
export function formatMergedPullRequestEntry(pullRequest){
 const number=Number(pullRequest?.number);
 if(!Number.isInteger(number)||number<1)throw new TypeError("A valid merged pull request number is required.");
 const mergedAt=Date.parse(pullRequest.merged_at||"");
 if(!Number.isFinite(mergedAt))throw new TypeError("A valid merged timestamp is required.");
 const title=safeTitle(pullRequest.title);
 const taskIds=[...new Set(title.match(/\b(?:A|B)-\d{3}\b/g)||[])];
 const candidate=String(pullRequest.merge_commit_sha||pullRequest.head?.sha||"");
 const commit=/^[a-f0-9]{7,40}$/i.test(candidate)?candidate:"unavailable";
 const date=new Date(mergedAt).toISOString().slice(0,10);
 return"<!-- merged-pr:"+number+" -->\n### PR #"+number+" — "+title+"\n- Merged: "+date+"\n- Tasks: "+(taskIds.join(", ")||"Unclassified")+"\n- Commit: `"+commit+"`\n\n";
}
export function insertMergedPullRequest(existing,pullRequest){
 const current=String(existing??"");
 const number=Number(pullRequest?.number);
 if(!Number.isInteger(number)||number<1)throw new TypeError("A valid merged pull request number is required.");
 const marker="<!-- merged-pr:"+number+" -->";
 if(current.includes(marker))return{content:current,changed:false};
 const entry=formatMergedPullRequestEntry(pullRequest);
 const header="# Changelog";
 if(current.startsWith(header)){
  const rest=current.slice(header.length).replace(/^\s*/,"");
  return{content:header+"\n\n"+entry+rest,changed:true};
 }
 return{content:header+"\n\n"+entry+current,changed:true};
}
async function main(){
 const eventPath=process.env.GITHUB_EVENT_PATH,repository=process.env.GITHUB_REPOSITORY,token=process.env.GITHUB_TOKEN;
 if(!eventPath||!repository||!token)throw new Error("GITHUB_EVENT_PATH, GITHUB_REPOSITORY and GITHUB_TOKEN are required.");
 const event=JSON.parse(await readFile(eventPath,"utf8")),pullRequest=event.pull_request;
 if(event.action!=="closed"||!pullRequest?.merged){process.stdout.write("Pull request was not merged; changelog unchanged.\n");return;}
 const api="https://api.github.com/repos/"+repository+"/contents/CHANGELOG.md";
 const headers={Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28"};
 const response=await fetch(api,{headers});
 let current="# Changelog\n\n",sha;
 if(response.ok){const file=await response.json();current=Buffer.from(file.content.replace(/\n/g,""),"base64").toString("utf8");sha=file.sha;}
 else if(response.status!==404)throw new Error("Could not read CHANGELOG.md: HTTP "+response.status);
 const updated=insertMergedPullRequest(current,pullRequest);
 if(!updated.changed){process.stdout.write("PR #"+pullRequest.number+" is already recorded.\n");return;}
 const body={message:"docs(changelog): record merged PR #"+pullRequest.number,content:Buffer.from(updated.content,"utf8").toString("base64"),branch:"main"};
 if(sha)body.sha=sha;
 const write=await fetch(api,{method:"PUT",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify(body)});
 if(!write.ok)throw new Error("Could not update CHANGELOG.md: HTTP "+write.status+" "+(await write.text()).slice(0,500));
 process.stdout.write("Recorded merged PR #"+pullRequest.number+" in CHANGELOG.md.\n");
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
