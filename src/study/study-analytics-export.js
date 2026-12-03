const MAX_RECORDS=10000;
const text=value=>String(value??"");
function safeText(value){const raw=text(value);return /^[\s]*[=+@-]/.test(raw)?"'"+raw:raw;}
function cell(value,{numeric=false}={}){const raw=numeric?text(value):safeText(value);return '"'+raw.replace(/"/g,'""')+'"';}
function csvRow(values){return values.map((value,index)=>cell(value,{numeric:index>=3})).join(",");}
export function buildStudyAnalyticsCsv({studySessions=[],focusSessions=[],quizResults=[]}={}){
 for(const rows of [studySessions,focusSessions,quizResults])if(!Array.isArray(rows)||rows.length>MAX_RECORDS)throw new RangeError("Export accepts up to 10,000 records per category.");
 const lines=[csvRow(["Date","Type","Subject or topic","Minutes","Score","Total questions","Percent"])];
 for(const item of studySessions){if(!Number.isFinite(item?.endedAt)||!Number.isFinite(item?.durationMinutes))continue;lines.push(csvRow([new Date(item.endedAt).toISOString(),"Study session",item.subject,item.durationMinutes,"","",""]));}
 for(const item of focusSessions){if(!Number.isFinite(item?.completedAt)||!Number.isFinite(item?.minutes))continue;lines.push(csvRow([new Date(item.completedAt).toISOString(),"Focus session",item.subject,item.minutes,"","",""]));}
 for(const item of quizResults){if(!Number.isFinite(item?.createdAt)||!Number.isFinite(item?.score)||!Number.isFinite(item?.total))continue;lines.push(csvRow([new Date(item.createdAt).toISOString(),"Quiz",item.topic,"",item.score,item.total,Number.isFinite(item.percent)?item.percent:Math.round(item.score/item.total*100)]));}
 return lines.join("\r\n")+"\r\n";
}
function button(label,action){const node=document.createElement("button");node.type="button";node.className="drawer-action";node.textContent=label;node.addEventListener("click",action);return node;}
function mountAnalyticsExport(){
 const mount=document.getElementById("studyMount"),api=window.ULTRON?.study;if(!mount||mount.dataset.ready!=="true"||!api||mount.querySelector(".study-analytics-export"))return;
 const panel=document.createElement("section");panel.className="study-analytics-export";panel.setAttribute("aria-label","Export study analytics");
 const label=document.createElement("p");label.textContent="Export completed study sessions, focus sessions and quiz results as a CSV spreadsheet. Data stays on this device.";
 const status=document.createElement("p");status.className="study-analytics-export-status";status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 const exportButton=button("EXPORT STUDY ANALYTICS CSV",()=>{try{const csv=buildStudyAnalyticsCsv({studySessions:api.sessions.list(),focusSessions:api.focusSessions?.list?.()||[],quizResults:api.quiz.history()});const blob=new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),anchor=document.createElement("a");anchor.href=url;anchor.download="oracle-study-analytics-"+new Date().toISOString().slice(0,10)+".csv";anchor.hidden=true;panel.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent="CSV export prepared. Included completed sessions, focus sessions and quiz results."; }catch(error){status.textContent=error.message||"Could not export study analytics."; }});
 panel.append(label,exportButton,status);mount.append(panel);
}
if(typeof window!=="undefined"&&typeof MutationObserver!=="undefined"){const observer=new MutationObserver(mountAnalyticsExport);if(document.body)observer.observe(document.body,{childList:true,subtree:true});window.addEventListener("ultron:ready",mountAnalyticsExport);setTimeout(mountAnalyticsExport,0);}
