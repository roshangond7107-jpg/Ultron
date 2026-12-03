export function normalizeTextContent(value){
 if(typeof value!=="string")throw new TypeError("Text document content must be a string.");
 if(value.includes("\0"))throw new TypeError("This file appears to contain binary data, not plain text.");
 return value.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n");
}
export async function readTextDocument(file,{maxBytes=10*1024*1024}={}){
 if(!file||typeof file.text!=="function"||typeof file.name!=="string")throw new TypeError("Choose a TXT or Markdown file.");
 const name=file.name.trim(),extension=name.toLowerCase().split(".").pop();
 if(!["txt","md","markdown"].includes(extension))throw new TypeError("Only .txt and .md files are supported.");
 const size=Number(file.size)||0;if(size>maxBytes)throw new RangeError("Text files must be 10 MB or smaller.");
 const text=normalizeTextContent(await file.text());if(!text.trim())throw new TypeError("The text file is empty.");
 return{name,fileType:extension==="markdown"?"md":extension,text,characterCount:text.length,lineCount:text.split("\n").length};
}
