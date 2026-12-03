const MAX_BYTES=1024*1024,MAX_ROWS=500;
function parseCells(line){const cells=[];let value="",quoted=false;for(let i=0;i<line.length;i++){const ch=line[i];if(ch==='"'){if(quoted&&line[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}else if(ch===","&&!quoted){cells.push(value);value="";}else value+=ch;}if(quoted)throw new TypeError("CSV contains an unclosed quoted field.");cells.push(value);return cells;}
function parseRecords(text){const rows=[];let row=[],cell="",quoted=false;for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(ch===","&&!quoted){row.push(cell);cell="";}else if((ch==="\n"||ch==="\r")&&!quoted){if(ch==="\r"&&text[i+1]==="\n")i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell="";}else cell+=ch;}if(quoted)throw new TypeError("CSV contains an unclosed quoted field.");row.push(cell);if(row.some(v=>v.trim()))rows.push(row);return rows;}
const key=value=>String(value||"").trim().toLowerCase().replace(/[ _-]+/g,"");
const get=(record,headers,names)=>{for(const name of names){const i=headers.indexOf(name);if(i>=0&&record[i]?.trim())return record[i].trim();}return"";};
function parseDate(value){const date=new Date(value);return Number.isFinite(date.getTime())?date.getTime():null;}
function localDateTime(date,time){if(!date||!time)return null;return parseDate(date+"T"+time);}
export function parseTimetableCsv(source){
 if(typeof source!=="string")throw new TypeError("Choose a text CSV file.");
 if(new TextEncoder().encode(source).length>MAX_BYTES)throw new RangeError("CSV files must be 1 MB or smaller.");
 const records=parseRecords(source.replace(/^\uFEFF/,""));if(records.length<2)throw new TypeError("CSV needs a header and at least one class row.");
 const headers=records[0].map(key),titleIndex=headers.findIndex(x=>["title","subject","class","classname"].includes(x));
 if(titleIndex<0)throw new TypeError("Add a title or subject column.");
 if(records.length-1>MAX_ROWS)throw new RangeError("Import up to 500 class rows at a time.");
 const rows=[],errors=[];
 records.slice(1).forEach((record,index)=>{
  const title=record[titleIndex]?.trim()||"",startRaw=get(record,headers,["startsat","startdatetime","datetime","start"]),date=get(record,headers,["date","classdate"]),startTime=get(record,headers,["starttime","time"]);
  const startsAt=startRaw?parseDate(startRaw):localDateTime(date,startTime);
  const endRaw=get(record,headers,["endsat","enddatetime"]),endTime=get(record,headers,["endtime"]),endDate=get(record,headers,["enddate"])||date;
  const endsAt=endRaw?parseDate(endRaw):(endTime?localDateTime(endDate,endTime):null);
  if(!title){errors.push({row:index+2,reason:"Missing class title"});return;}
  if(startsAt===null){errors.push({row:index+2,reason:"Invalid start date/time"});return;}
  if(endsAt!==null&&endsAt<=startsAt){errors.push({row:index+2,reason:"End must be after start"});return;}
  rows.push({title,startsAt,endsAt});
 });
 return{rows,errors,total:records.length-1};
}
