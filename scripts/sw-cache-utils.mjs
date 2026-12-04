import { createHash } from "node:crypto";

export function extractPrecacheAssets(source){
 const match=String(source??"").match(/c\.addAll\(\s*\[([\s\S]*?)\]\s*\)/);
 if(!match)throw new TypeError("Could not find the service-worker precache array.");
 const raw=match[1],assets=[...raw.matchAll(/'([^']*)'/g)].map(item=>item[1]);
 const residue=raw.replace(/'[^']*'/g,"").replace(/[\s,]/g,"");
 if(residue)throw new TypeError("Precache entries must be plain single-quoted asset paths.");
 if(!assets.length)throw new TypeError("The service-worker precache list cannot be empty.");
 if(new Set(assets).size!==assets.length)throw new TypeError("The service-worker precache list contains duplicate paths.");
 for(const asset of assets){
  let decoded;try{decoded=decodeURIComponent(asset);}catch{throw new TypeError("Invalid encoded precache path: "+asset);}
  const segments=decoded.split("/");
  if(!asset||asset.startsWith("/")||/^(?:https?:)?\/\//i.test(asset)||asset.includes("\\")||asset.includes("?")||asset.includes("#")||(asset!=="./"&&(segments.includes("..")||segments.includes(".")||segments.includes(""))))throw new TypeError("Invalid local precache path: "+asset);
 }
 return assets;
}
function normalizedAssetContents(asset,contents){
 const value=contents??"";
 const path=asset==="./"?"index.html":asset;
 if(!/\.(?:css|html|js|json|svg|txt|webmanifest|xml)$/i.test(path))return value;
 const text=Buffer.isBuffer(value)?value.toString("utf8"):String(value);
 return text.replace(/\r\n?/g,"\n");
}
export function computeServiceWorkerCacheName(source,assetContents={}){
 const assets=extractPrecacheAssets(source).slice().sort(),hash=createHash("sha256");
 for(const asset of assets){hash.update(asset);hash.update("\0");hash.update(normalizedAssetContents(asset,assetContents[asset]));hash.update("\0");}
 return"oracle-"+hash.digest("hex").slice(0,12);
}
export function updateServiceWorkerCache(source,{assetContents={}}={}){
 const content=String(source??""),match=content.match(/const\s+C\s*=\s*(['"])([^'"]+)\1\s*;/);
 if(!match)throw new TypeError("Could not find the service-worker cache constant.");
 const cacheName=computeServiceWorkerCacheName(content,assetContents);
 return{content:content.replace(match[0],"const C = '"+cacheName+"';"),cacheName,changed:match[2]!==cacheName,currentCacheName:match[2]};
}
