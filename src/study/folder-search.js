const ALLOWED=new Set(["pdf","docx","pptx","xlsx","csv","txt","md","markdown","png","jpg","jpeg","webp"]);
const TEXT_EXTENSIONS=new Set(["csv","txt","md","markdown"]);
function extension(name){const parts=String(name||"").toLowerCase().split(".");return parts.length>1?parts.pop():"";}
export async function searchDirectoryHandle(directoryHandle,query,{maxFiles=1000,maxDepth=4,maxTextFileBytes=2*1024*1024,maxTotalTextBytes=20*1024*1024,includeContent=true}={}){
 const term=String(query||"").trim().toLowerCase();if(term.length<2)throw new TypeError("Enter at least two characters to search approved folders.");
 if(!directoryHandle||directoryHandle.kind!=="directory"||typeof directoryHandle.entries!=="function")throw new TypeError("A valid approved directory handle is required.");
 if(typeof directoryHandle.queryPermission==="function"){const permission=await directoryHandle.queryPermission({mode:"read"});if(permission!=="granted")throw new Error("Read permission is not currently granted for "+directoryHandle.name+". Re-approve this folder before searching.");}
 const results=[];let scannedFiles=0,totalTextBytes=0,truncated=false;
 const walk=async(directory,path,depth)=>{for await(const [name,entry] of directory.entries()){if(scannedFiles>=maxFiles){truncated=true;return;}const relative=path?path+"/"+name:name;if(entry.kind==="directory"){if(depth<maxDepth)await walk(entry,relative,depth+1);if(truncated)return;continue;}if(entry.kind!=="file")continue;const ext=extension(name);if(!ALLOWED.has(ext))continue;scannedFiles++;let file;try{file=await entry.getFile();}catch{continue;}const nameMatch=name.toLowerCase().includes(term)||relative.toLowerCase().includes(term);let contentMatch=false;if(!nameMatch&&includeContent&&TEXT_EXTENSIONS.has(ext)&&file.size<=maxTextFileBytes&&totalTextBytes+file.size<=maxTotalTextBytes){try{const content=await file.text();totalTextBytes+=file.size;contentMatch=content.toLowerCase().includes(term);}catch{}}if(nameMatch||contentMatch)results.push({name,path:relative,extension:ext,size:file.size,lastModified:file.lastModified||null,matchedIn:nameMatch?"name":"content"});}};
 await walk(directoryHandle,"",0);
 return{folderName:directoryHandle.name,query:term,results,scannedFiles,totalTextBytes,truncated};
}
export async function searchApprovedFolders(folders,query,options={}){
 if(!Array.isArray(folders))throw new TypeError("Approved folders must be an array.");
 const results=[],errors=[];let scannedFiles=0,totalTextBytes=0,truncated=false;
 for(const folder of folders){if(!folder?.handle)continue;try{const result=await searchDirectoryHandle(folder.handle,query,options);scannedFiles+=result.scannedFiles;totalTextBytes+=result.totalTextBytes;truncated=truncated||result.truncated;results.push(...result.results.map(item=>({...item,folderId:folder.id,folderName:folder.name||result.folderName})));}catch(error){errors.push({folderId:folder.id,folderName:folder.name||folder.handle.name,message:error.message||"Folder search failed."});}}
 return{query:String(query||"").trim(),results,errors,scannedFiles,totalTextBytes,truncated};
}
