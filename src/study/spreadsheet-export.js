const MAX_TABLES=25,MAX_ROWS=50000,MAX_COLUMNS=256;
const text=value=>value===null||value===undefined?"":String(value);
function validateTables(tables){
 if(!Array.isArray(tables)||!tables.length)throw new TypeError("Choose a saved document that contains tables first.");
 if(tables.length>MAX_TABLES)throw new RangeError("A maximum of "+MAX_TABLES+" tables can be exported at once.");
 return tables.map((table,index)=>{
  const rows=Array.isArray(table?.rows)?table.rows:[];
  if(rows.length>MAX_ROWS)throw new RangeError("Table "+(index+1)+" exceeds the "+MAX_ROWS+" row export limit.");
  const width=rows.reduce((max,row)=>Math.max(max,Array.isArray(row)?row.length:0),0);
  if(width>MAX_COLUMNS)throw new RangeError("Table "+(index+1)+" exceeds the "+MAX_COLUMNS+" column export limit.");
  return{sheetName:String(table?.sheetName||table?.name||"Table "+(index+1)),rows:rows.map(row=>Array.isArray(row)?row.map(text):[])};
 });
}
function safeName(value){const name=String(value||"Table").replace(/[\\/?*:[\]]/g," ").trim().replace(/\s+/g," ").slice(0,31);return name||"Table";}
function uniqueSheetNames(tables){const used=new Set();return tables.map((table,index)=>{const base=safeName(table.sheetName||"Table "+(index+1));let name=base,n=2;while(used.has(name.toLowerCase())){const suffix=" "+n++;name=base.slice(0,31-suffix.length)+suffix;}used.add(name.toLowerCase());return name;});}
function csvCell(value){let cell=text(value);if(/^[=+\-@\t\r]/.test(cell))cell="'"+cell;return '"'+cell.replace(/"/g,'""')+'"';}
export function createCsvExports(tables){
 const normalized=validateTables(tables);
 return normalized.map((table,index)=>({filename:safeName(table.sheetName||"Table "+(index+1)).replace(/\s+/g,"-")+".csv",content:"\uFEFF"+table.rows.map(row=>row.map(csvCell).join(",")).join("\r\n")}));
}
function xml(value){return text(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");}
function columnName(index){let n=index+1,result="";while(n){const rem=(n-1)%26;result=String.fromCharCode(65+rem)+result;n=Math.floor((n-1)/26);}return result;}
function worksheetXml(rows){
 const body=rows.map((row,rowIndex)=>{const cells=row.map((value,columnIndex)=>{const ref=columnName(columnIndex)+(rowIndex+1);return'<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>';}).join("");return'<row r="'+(rowIndex+1)+'">'+cells+'</row>';}).join("");
 return'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+body+'</sheetData></worksheet>';
}
export async function buildXlsxBlob(tables,JSZipImpl){
 if(typeof JSZipImpl!=="function")throw new TypeError("The local spreadsheet export library is unavailable.");
 const normalized=validateTables(tables),names=uniqueSheetNames(normalized),zip=new JSZipImpl();
 const types=['<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>','<Default Extension="xml" ContentType="application/xml"/>',...normalized.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'),'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'];
 zip.file("[Content_Types].xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+types.join("")+'</Types>');
 zip.file("_rels/.rels",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 const sheets=names.map((name,index)=>'<sheet name="'+xml(name)+'" sheetId="'+(index+1)+'" r:id="rId'+(index+1)+'"/>').join("");
 zip.file("xl/workbook.xml",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets+'</sheets></workbook>');
 const relationships=normalized.map((_,index)=>'<Relationship Id="rId'+(index+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(index+1)+'.xml"/>').join("");
 zip.file("xl/_rels/workbook.xml.rels",'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+relationships+'</Relationships>');
 normalized.forEach((table,index)=>zip.file("xl/worksheets/sheet"+(index+1)+".xml",worksheetXml(table.rows)));
 return zip.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}