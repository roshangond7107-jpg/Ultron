const MAIN_NS="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL_NS="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG_REL_NS="http://schemas.openxmlformats.org/package/2006/relationships";
function parseXml(xml,DOMParserImpl){const errors=[],parser=new DOMParserImpl({errorHandler:{warning:()=>{},error:message=>errors.push(message),fatalError:message=>errors.push(message)}}),parsed=parser.parseFromString(xml,"application/xml");if(errors.length||parsed.getElementsByTagName?.("parsererror")?.length)throw new TypeError("Spreadsheet XML is malformed.");return parsed;}
function parseCsvRecords(source,{maxRows=10000,maxColumns=500}={}){
 const rows=[];let row=[],value="",quoted=false;
 for(let i=0;i<source.length;i++){const ch=source[i];if(ch==='"'){if(quoted&&source[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}else if(ch===","&&!quoted){row.push(value);value="";}else if((ch==="\n"||ch==="\r")&&!quoted){if(ch==="\r"&&source[i+1]==="\n")i++;row.push(value);if(row.some(cell=>cell.trim()))rows.push(row);row=[];value="";if(rows.length>maxRows)throw new RangeError("CSV exceeds the "+maxRows+" row safety limit.");}else value+=ch;}
 if(quoted)throw new TypeError("CSV contains an unclosed quoted field.");row.push(value);if(row.some(cell=>cell.trim()))rows.push(row);
 if(rows.length>maxRows)throw new RangeError("CSV exceeds the "+maxRows+" row safety limit.");
 if(rows.some(cells=>cells.length>maxColumns))throw new RangeError("CSV exceeds the "+maxColumns+" column safety limit.");
 return rows.map(cells=>cells.map(cell=>cell.trim()));
}
function tableText(tables){return tables.map(table=>"[Sheet: "+table.sheetName+"]\n"+table.rows.map(row=>row.map(value=>String(value??"")).join("\t")).join("\n")).join("\n\n");}
function normalizeTarget(target){const source=target.startsWith("/")?target.slice(1):"xl/"+target,parts=[];for(const part of source.split("/")){if(!part||part===".")continue;if(part==="..")parts.pop();else parts.push(part);}return parts.join("/");}
function allText(node,localName){return Array.from(node.getElementsByTagNameNS(MAIN_NS,localName)).map(item=>item.textContent||"").join("");}
function columnIndex(reference){const match=String(reference||"").match(/^([A-Z]+)/i);if(!match)return null;let value=0;for(const char of match[1].toUpperCase())value=value*26+char.charCodeAt(0)-64;return value-1;}
function parseWorksheet(xml,{DOMParserImpl,sheetName,maxRows,maxColumns,sharedStrings}){
 const parsed=parseXml(xml,DOMParserImpl),root=parsed.documentElement;if(!root||root.localName!=="worksheet")throw new TypeError("A worksheet XML part is invalid.");
 const sheetData=parsed.getElementsByTagNameNS(MAIN_NS,"sheetData")[0];if(!sheetData)return{sheetName,rows:[],rowCount:0,columnCount:0};
 const rowNodes=Array.from(sheetData.getElementsByTagNameNS(MAIN_NS,"row"));if(rowNodes.length>maxRows)throw new RangeError("Worksheet exceeds the "+maxRows+" row safety limit.");
 const rows=[];let maxColumn=0;
 for(const rowNode of rowNodes){const cells=Array.from(rowNode.getElementsByTagNameNS(MAIN_NS,"c")),row=[];let sequential=0;for(const cell of cells){const column=columnIndex(cell.getAttribute("r"))??sequential;sequential=column+1;if(column>=maxColumns)throw new RangeError("Worksheet exceeds the "+maxColumns+" column safety limit.");const type=cell.getAttribute("t"),valueNode=cell.getElementsByTagNameNS(MAIN_NS,"v")[0],raw=valueNode?.textContent??"";let value=raw;if(type==="s"){const index=Number(raw);value=sharedStrings[index]??"";}else if(type==="inlineStr")value=allText(cell,"t");else if(type==="b")value=raw==="1"?"TRUE":"FALSE";while(row.length<=column)row.push("");row[column]=value;maxColumn=Math.max(maxColumn,column+1);}if(row.some(value=>String(value).trim()))rows.push(row);}
 return{sheetName,rows,rowCount:rows.length,columnCount:maxColumn};
}
export function parseCsvTable(source,{maxBytes=25*1024*1024,maxRows=10000,maxColumns=500}={}){
 if(typeof source!=="string")throw new TypeError("CSV content must be text.");
 if(new TextEncoder().encode(source).length>maxBytes)throw new RangeError("CSV exceeds the file-size safety limit.");
 const rows=parseCsvRecords(source.replace(/^\uFEFF/,""),{maxRows,maxColumns});if(!rows.length)throw new TypeError("CSV contains no table rows.");
 const table={sheetName:"CSV",rows,rowCount:rows.length,columnCount:Math.max(...rows.map(row=>row.length))};
 return{tables:[table],text:tableText([table]),rowCount:table.rowCount,columnCount:table.columnCount};
}
export async function readXlsxArchive(archive,{DOMParserImpl=globalThis.DOMParser,maxSheets=100,maxRows=10000,maxColumns=500,maxXmlBytes=20*1024*1024}={}){
 if(!archive||!archive.files||typeof archive.file!=="function")throw new TypeError("A readable XLSX archive is required.");
 if(typeof DOMParserImpl!=="function")throw new Error("An XML parser is unavailable in this browser.");
 const workbookEntry=archive.file("xl/workbook.xml"),relsEntry=archive.file("xl/_rels/workbook.xml.rels");if(!workbookEntry||!relsEntry)throw new TypeError("The XLSX workbook structure is incomplete.");
 const workbookXml=await workbookEntry.async("string"),relsXml=await relsEntry.async("string");
 if(workbookXml.length>maxXmlBytes||relsXml.length>maxXmlBytes)throw new RangeError("XLSX workbook metadata exceeds the XML safety limit.");
 const workbook=parseXml(workbookXml,DOMParserImpl),relationships=parseXml(relsXml,DOMParserImpl),sheetNodes=Array.from(workbook.getElementsByTagNameNS(MAIN_NS,"sheet"));
 if(!sheetNodes.length)throw new TypeError("The XLSX workbook contains no sheets.");if(sheetNodes.length>maxSheets)throw new RangeError("XLSX exceeds the "+maxSheets+" sheet safety limit.");
 const targets=new Map(Array.from(relationships.getElementsByTagNameNS(PKG_REL_NS,"Relationship")).map(item=>[item.getAttribute("Id"),normalizeTarget(item.getAttribute("Target")||"")]));
 let sharedStrings=[];const sharedEntry=archive.file("xl/sharedStrings.xml");if(sharedEntry){const size=Number(sharedEntry._data?.uncompressedSize)||0;if(size>maxXmlBytes)throw new RangeError("XLSX shared strings exceed the XML safety limit.");const sharedXml=await sharedEntry.async("string"),shared=parseXml(sharedXml,DOMParserImpl);sharedStrings=Array.from(shared.getElementsByTagNameNS(MAIN_NS,"si")).map(item=>allText(item,"t"));}
 const tables=[];
 for(const node of sheetNodes){const name=node.getAttribute("name")||"Sheet "+(tables.length+1),relId=node.getAttributeNS(REL_NS,"id")||node.getAttribute("r:id"),target=targets.get(relId);if(!target)continue;const entry=archive.file(target);if(!entry)continue;const size=Number(entry._data?.uncompressedSize)||0;if(size>maxXmlBytes)throw new RangeError("Worksheet "+name+" exceeds the XML safety limit.");const xml=await entry.async("string");tables.push(parseWorksheet(xml,{DOMParserImpl,sheetName:name,maxRows,maxColumns,sharedStrings}));}
 if(!tables.length)throw new TypeError("No readable worksheet data was found.");
 return{tables,text:tableText(tables),sheetCount:tables.length,rowCount:tables.reduce((sum,item)=>sum+item.rowCount,0)};
}
