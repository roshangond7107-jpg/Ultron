export function filterCommandPalette(commands,query=""){
 if(!Array.isArray(commands))throw new TypeError("Command palette entries must be an array.");
 const tokens=String(query??"").normalize("NFKC").toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
 return commands.map((command,index)=>{
  if(!command||!String(command.label||"").trim())return null;
  const searchable=[command.label,command.description,...(Array.isArray(command.keywords)?command.keywords:[])].join(" ").normalize("NFKC").toLocaleLowerCase();
  if(!tokens.every(token=>searchable.includes(token)))return null;
  const label=String(command.label).normalize("NFKC").toLocaleLowerCase();
  const score=tokens.reduce((total,token)=>total+(label===token?4:label.startsWith(token)?3:label.includes(token)?2:1),0);
  return{command,index,score};
 }).filter(Boolean).sort((a,b)=>b.score-a.score||a.index-b.index).map(item=>item.command);
}
