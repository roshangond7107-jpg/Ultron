const STOP=new Set("the and for with that this from into then than when where which while about after before because their there these those have has had are was were been being will would should could can may might not but or nor of to in on at by as is it an a be do does did if so we they them you your our its".split(" "));
const SECTION_MARKER=/\[(?:(?:OCR )?Page ([0-9]+)|Slide ([0-9]+)|Sheet: ([^\]]+))\]/g;
function words(text){return(String(text||"").toLowerCase().match(/[a-z0-9]+|[\u0900-\u097f]+/gu)||[]).filter(word=>word.length>1&&!STOP.has(word));}
function buildSections(text,maxSections){
 const markers=[...text.matchAll(SECTION_MARKER)];
 let sections=[];
 if(markers.length){sections=markers.map((marker,index)=>{const start=marker.index+marker[0].length,end=index+1<markers.length?markers[index+1].index:text.length,name=marker[1]?"Page "+marker[1]:marker[2]?"Slide "+marker[2]:"Sheet: "+marker[3].trim();return{name,text:text.slice(start,end).trim()};});}
 else{
  const headings=[...text.matchAll(/^#{1,6}\s+(.+)$/gm)];
  if(headings.length){sections=headings.map((heading,index)=>{const start=heading.index+heading[0].length,end=index+1<headings.length?headings[index+1].index:text.length;return{name:heading[1].trim(),text:text.slice(start,end).trim()};});}
  else{sections=text.split(/\n{2,}/).map((value,index)=>({name:"Section "+(index+1),text:value.trim()})).filter(item=>item.text);}
 }
 if(sections.length>maxSections)throw new RangeError("Document exceeds the "+maxSections+" section comparison limit.");
 return sections.map(section=>({...section,terms:new Set(words(section.text))})).filter(section=>section.terms.size);
}
function overlap(a,b){let common=0;for(const word of a)if(b.has(word))common++;const union=a.size+b.size-common;return union?common/union:0;}
function details(a,b){const common=[...a.terms].filter(word=>b.terms.has(word)).sort(),onlyA=[...a.terms].filter(word=>!b.terms.has(word)).sort(),onlyB=[...b.terms].filter(word=>!a.terms.has(word)).sort(),similarity=overlap(a.terms,b.terms);return{sectionA:a.name,sectionB:b.name,similarity:Math.round(similarity*100),label:similarity>=.65?"High overlap":similarity>=.3?"Some overlap":"Low overlap",matchedBy:a.name.toLowerCase()===b.name.toLowerCase()?"section name":"content",commonTerms:common.slice(0,8),onlyInA:onlyA.slice(0,6),onlyInB:onlyB.slice(0,6)};}
export function compareDocumentsBySection(firstText,secondText,{maxChars=100000,maxSections=100,minimumMatch=.15}={}){
 if(typeof firstText!=="string"||!firstText.trim()||typeof secondText!=="string"||!secondText.trim())throw new TypeError("Choose two saved documents to compare.");
 if(firstText.length>maxChars||secondText.length>maxChars)throw new RangeError("Each document must be 100,000 characters or smaller for one-pass comparison.");
 const first=buildSections(firstText,maxSections),second=buildSections(secondText,maxSections),used=new Set(),matched=[],removed=[];
 for(const section of first){let candidate=-1,method="content";const named=second.findIndex((item,index)=>!used.has(index)&&item.name.toLowerCase()===section.name.toLowerCase());if(named>=0){candidate=named;method="section name";}else if(!/^(Page |Slide |Sheet: )/i.test(section.name)){let best=0;second.forEach((item,index)=>{if(used.has(index))return;const score=overlap(section.terms,item.terms);if(score>best){best=score;candidate=index;}});if(candidate>=0&&overlap(section.terms,second[candidate].terms)<minimumMatch)candidate=-1;}
  if(candidate<0){removed.push({name:section.name,termCount:section.terms.size});continue;}used.add(candidate);matched.push({...details(section,second[candidate]),matchedBy:method});
 }
 const added=second.filter((_,index)=>!used.has(index)).map(section=>({name:section.name,termCount:section.terms.size}));
 return{matched,added,removed,sectionCountA:first.length,sectionCountB:second.length,method:"local-keyword-overlap",notice:"Comparison is based on section names and shared terms. It identifies overlap and differences, not factual correctness."};
}
