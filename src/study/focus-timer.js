const KEY="oracle_study_focus_sessions";
const copy=value=>JSON.parse(JSON.stringify(value));
const localDay=value=>{const d=new Date(value);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
const validMinutes=value=>{const n=Math.floor(Number(value));if(!Number.isFinite(n)||n<1||n>180)throw new TypeError("Focus duration must be between 1 and 180 minutes.");return n;};
export function createFocusTimer({storage=globalThis.localStorage,now=()=>Date.now()}={}){
 const read=()=>{try{const value=JSON.parse(storage?.getItem(KEY)||"[]");return Array.isArray(value)?value.filter(x=>x&&Number.isFinite(x.completedAt)&&Number.isFinite(x.minutes)):[];}catch{return[];}};
 const write=items=>{try{storage?.setItem(KEY,JSON.stringify(items));return true;}catch{return false;}};
 const list=()=>copy(read().sort((a,b)=>b.completedAt-a.completedAt));
 const record=(minutes=25,completedAt=now(),subject="Study")=>{const duration=validMinutes(minutes),at=Number(completedAt);if(!Number.isFinite(at))throw new TypeError("A valid completion time is required.");const item={id:"focus-"+at.toString(36)+"-"+Math.random().toString(36).slice(2,7),minutes:duration,subject:String(subject||"Study").trim().slice(0,80)||"Study",completedAt:at,day:localDay(at)};const all=read();all.push(item);if(!write(all))throw new Error("Focus history could not be saved. Check browser storage.");return copy(item);};
 const stats=()=>{const all=read(),today=localDay(now()),days=new Set(all.map(x=>x.day||localDay(x.completedAt)));let streak=0;const cursor=new Date(now());if(!days.has(today))cursor.setDate(cursor.getDate()-1);while(days.has(localDay(cursor))){streak++;cursor.setDate(cursor.getDate()-1);}const weekStart=now()-7*86400000,week=all.filter(x=>x.completedAt>=weekStart);return{totalSessions:all.length,totalMinutes:all.reduce((sum,x)=>sum+x.minutes,0),todaySessions:all.filter(x=>(x.day||localDay(x.completedAt))===today).length,streakDays:streak,weekSessions:week.length,weekMinutes:week.reduce((sum,x)=>sum+x.minutes,0)};};
 return Object.freeze({record,list,stats});
}
function addStyles(){if(document.getElementById("oracle-focus-timer-styles"))return;const style=document.createElement("style");style.id="oracle-focus-timer-styles";style.textContent=".focus-timer-panel{display:grid;gap:9px;margin:12px 0;padding:12px;border:1px solid #482126;border-radius:10px;background:#10090a}.focus-timer-panel h4{margin:0;color:#ff858b;font:600 10px ui-monospace,monospace;letter-spacing:.1em}.focus-timer-panel input,.focus-timer-panel select{width:100%;min-width:0;padding:9px;border:1px solid #713039;border-radius:8px;background:#170d0f;color:#fff;font:inherit}.focus-timer-clock{margin:2px 0;text-align:center;color:#ffe9e9;font:700 clamp(32px,8vw,46px) ui-monospace,monospace;font-variant-numeric:tabular-nums}.focus-timer-controls{display:flex;gap:8px;flex-wrap:wrap}.focus-timer-controls button{flex:1 1 120px}.focus-timer-status,.focus-timer-stats{margin:0;color:#c7adaf;font-size:11px;line-height:1.5}.focus-timer-history{margin:0;padding-left:20px;color:#e8d5d7;font-size:11px;line-height:1.7}.focus-timer-history li{overflow-wrap:anywhere}";document.head.append(style);}
function makeButton(label,action){const button=document.createElement("button");button.type="button";button.className="drawer-action";button.textContent=label;button.addEventListener("click",action);return button;}
function mountFocusTimer(){
 const mount=document.getElementById("studyMount");if(!mount||mount.dataset.ready!=="true"||mount.querySelector(".focus-timer-panel"))return;
 addStyles();const api=window.ULTRON?.study?.focusSessions||createFocusTimer(),panel=document.createElement("section");panel.className="focus-timer-panel";panel.setAttribute("aria-label","Focus timer and session history");
 const heading=document.createElement("h4");heading.textContent="FOCUS TIMER · POMODORO";
 const subject=document.createElement("input");subject.type="text";subject.maxLength=80;subject.placeholder="What are you studying?";subject.setAttribute("aria-label","Focus session subject");
 const duration=document.createElement("select");duration.setAttribute("aria-label","Focus duration in minutes");for(const n of [15,25,30,45,50,60,90]){const option=document.createElement("option");option.value=String(n);option.textContent=n+" minutes";if(n===25)option.selected=true;duration.append(option);}
 const clock=document.createElement("p");clock.className="focus-timer-clock";clock.setAttribute("role","timer");clock.setAttribute("aria-live","off");clock.textContent="25:00";
 const status=document.createElement("p");status.className="focus-timer-status";status.setAttribute("role","status");status.setAttribute("aria-live","polite");status.textContent="Ready when you are.";
 const statsNode=document.createElement("p");statsNode.className="focus-timer-stats";
 const history=document.createElement("ol");history.className="focus-timer-history";
 const controls=document.createElement("div");controls.className="focus-timer-controls";
 let timer=null,deadline=0,remaining=25*60000,running=false;
 const refreshStats=()=>{const s=api.stats();statsNode.textContent="TODAY "+s.todaySessions+" · STREAK "+s.streakDays+" DAYS · WEEK "+s.weekMinutes+" MIN · TOTAL "+s.totalSessions+" SESSIONS";history.replaceChildren();api.list().slice(0,5).forEach(item=>{const li=document.createElement("li");li.textContent=item.subject+" · "+item.minutes+" min · "+new Date(item.completedAt).toLocaleString();history.append(li);});};
 const draw=()=>{const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));clock.textContent=String(Math.floor(left/60)).padStart(2,"0")+":"+String(left%60).padStart(2,"0");if(left===0){clearInterval(timer);timer=null;running=false;try{api.record(Number(duration.value),Date.now(),subject.value||"Study");status.textContent="Focus session complete. Your session was saved.";refreshStats();}catch(error){status.textContent=error.message||"Session complete, but history could not be saved.";}remaining=Number(duration.value)*60000;clock.textContent=String(Number(duration.value)).padStart(2,"0")+":00";startButton.textContent="START FOCUS";}};
 const startButton=makeButton("START FOCUS",()=>{if(running){remaining=Math.max(0,deadline-Date.now());clearInterval(timer);timer=null;running=false;startButton.textContent="RESUME FOCUS";status.textContent="Timer paused. Resume when ready.";return;}if(remaining<=0||startButton.dataset.fresh==="true")remaining=Number(duration.value)*60000;deadline=Date.now()+remaining;running=true;startButton.dataset.fresh="false";startButton.textContent="PAUSE";status.textContent="Focus session in progress. Keep this tab open for the timer.";timer=setInterval(draw,250);draw();});
 startButton.dataset.fresh="true";
 const resetButton=makeButton("RESET",()=>{if(timer)clearInterval(timer);timer=null;running=false;remaining=Number(duration.value)*60000;clock.textContent=String(Number(duration.value)).padStart(2,"0")+":00";startButton.textContent="START FOCUS";startButton.dataset.fresh="true";status.textContent="Timer reset. No session was recorded.";});
 duration.addEventListener("change",()=>{if(running)return;remaining=Number(duration.value)*60000;clock.textContent=String(Number(duration.value)).padStart(2,"0")+":00";startButton.dataset.fresh="true";});
 controls.append(startButton,resetButton);panel.append(heading,subject,duration,clock,controls,status,statsNode,history);mount.append(panel);refreshStats();
}
if(typeof window!=="undefined"&&typeof MutationObserver!=="undefined"){
 const observer=new MutationObserver(mountFocusTimer);
 if(document.body)observer.observe(document.body,{childList:true,subtree:true});
 window.addEventListener("ultron:ready",mountFocusTimer);
 setTimeout(mountFocusTimer,0);
}
