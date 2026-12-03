const GLOSSARY=[
 ["mitochondria","cell structures that release usable energy"],
 ["ATP","the small molecule cells use to transfer energy"],
 ["photosynthesis","the process plants use to make sugar with light"],
 ["osmosis","movement of water across a selectively permeable membrane"],
 ["diffusion","movement from a region of higher concentration to lower concentration"],
 ["enzyme","a biological helper that speeds up a chemical reaction"],
 ["homeostasis","keeping internal conditions stable"],
 ["alveoli","tiny air sacs in the lungs where gases are exchanged"],
 ["haemoglobin","a protein in red blood cells that carries oxygen"],
 ["hemoglobin","a protein in red blood cells that carries oxygen"],
 ["nephron","the kidney's tiny filtering unit"],
 ["neuron","a nerve cell that carries information"],
 ["DNA","the molecule that stores genetic instructions"],
 ["RNA","a molecule that helps cells use genetic instructions"],
 ["cell membrane","the thin boundary that controls what enters and leaves a cell"],
 ["chlorophyll","the green pigment that absorbs light in plants"],
 ["metabolism","the chemical reactions happening in a living thing"],
 ["concentration gradient","a difference in concentration between two regions"],
 ["selectively permeable","allowing some substances through while blocking others"],
 ["semi-permeable","allowing some substances through but not all"],
 ["oxidation","loss of electrons in a chemical reaction"],
 ["reduction","gain of electrons in a chemical reaction"],
 ["catalyst","a substance that speeds up a reaction without being used up"]
];
const REWRITES=[
 [/\bin order to\b/gi,"to"],[/\bdue to\b/gi,"because of"],[/\bas a result of\b/gi,"because of"],
 [/\bis responsible for producing\b/gi,"helps make"],[/\bis responsible for\b/gi,"helps with"],[/\bplays a role in\b/gi,"helps with"],
 [/\ba large number of\b/gi,"many"],[/\bis characterized by\b/gi,"has"],
 [/\bwith the help of\b/gi,"using"],[/\btherefore\b/gi,"so"],[/\bhowever\b/gi,"but"],
 [/\bapproximately\b/gi,"about"],[/\butilize\b/gi,"use"],[/\bcommence\b/gi,"start"],
 [/\bterminate\b/gi,"end"],[/\bsufficient\b/gi,"enough"],[/\bobtain\b/gi,"get"],
 [/\bdemonstrate\b/gi,"show"],[/\bsubsequently\b/gi,"then"],[/\bprior to\b/gi,"before"],
 [/\bcomprises\b/gi,"includes"],[/\bconsists of\b/gi,"is made of"],[/\bfacilitate\b/gi,"help"],
 [/\bregulate\b/gi,"control"],[/\bmaintain\b/gi,"keep"],[/\bpredominantly\b/gi,"mostly"],
 [/\bconsequently\b/gi,"so"],[/\bowing to\b/gi,"because of"],[/\bessential\b/gi,"needed"],
 [/\bcommonly\b/gi,"often"],[/\bindicates\b/gi,"shows"],[/\breferred to as\b/gi,"called"],
 [/\bphenomenon\b/gi,"event"],[/\borganism\b/gi,"living thing"]
];
export function explainParagraphSimply(input,{maxChars=3000,maxPoints=5}={}){
 if(typeof input!=="string"||!input.trim())throw new TypeError("Select a paragraph to explain.");
 const original=input.trim();if(original.length>maxChars)throw new RangeError("Select a shorter paragraph (maximum "+maxChars+" characters).");
 let simple=original;for(const [pattern,replacement] of REWRITES)simple=simple.replace(pattern,replacement);
 simple=simple.replace(/\s+/g," ").trim();
 const sentences=original.split(/(?<=[.!?])\s+/).map(value=>value.trim()).filter(Boolean);
 const keyPoints=sentences.slice(0,Math.max(1,Math.min(8,Math.floor(maxPoints)||5)));
 const lower=original.toLowerCase(),terms=GLOSSARY.filter(([term])=>lower.includes(term.toLowerCase())).map(([term,meaning])=>({term,meaning}));
 return{original,simpleVersion:"In simple words: "+simple,keyPoints,terms,method:"local-rules",notice:"This is a rule-based simplification. Check technical details against the original source."};
}
