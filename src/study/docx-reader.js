const WORD_NS="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
function nodeText(node){
 const name=node.localName||String(node.nodeName||"").split(":").pop();
 if(name==="t")return node.textContent||"";
 if(name==="tab")return "\t";
 if(name==="br"||name==="cr")return "\n";
 let value="";
 for(const child of Array.from(node.childNodes||[]))if(child.nodeType===1)value+=nodeText(child);
 return value;
}
export function extractDocxText(xml,{DOMParserImpl=globalThis.DOMParser}={}){
 if(typeof xml!=="string"||!xml.trim())throw new TypeError("DOCX document XML is empty.");
 if(typeof DOMParserImpl!=="function")throw new Error("An XML parser is unavailable in this browser.");
 const parseErrors=[];
 const parser=new DOMParserImpl({errorHandler:{warning:()=>{},error:message=>parseErrors.push(message),fatalError:message=>parseErrors.push(message)}});
 const parsed=parser.parseFromString(xml,"application/xml");
 const parserErrors=parsed.getElementsByTagName?.("parsererror");
 if(parseErrors.length||parserErrors?.length)throw new TypeError("DOCX document XML is malformed.");
 const root=parsed.documentElement;
 if(!root||root.localName!=="document")throw new TypeError("This file does not contain a valid Word document body.");
 const body=parsed.getElementsByTagNameNS(WORD_NS,"body")[0];
 if(!body)throw new TypeError("The DOCX document body is missing.");
 const paragraphs=Array.from(body.getElementsByTagNameNS(WORD_NS,"p"));
 return paragraphs.map(nodeText).join("\n").trim();
}
