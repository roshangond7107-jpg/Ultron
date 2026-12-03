const SENSITIVE=/password|passcode|one[ -]?time|otp|verification code|security code|cvv|cvc|credit card|card number|bank account|routing number|social security|ssn|\bpin\b/i;
const normalize=value=>String(value??"").normalize("NFKC").trim().toLocaleLowerCase();
export function buildFormFillPreview(fieldLabels,valuesJson,{maxFields=100,maxValueLength=5000}={}){
 const labels=String(fieldLabels??"").split(/\r?\n/).map(value=>value.trim()).filter(Boolean);
 if(!labels.length)throw new TypeError("Add at least one form field label.");
 if(labels.length>Math.max(1,Math.min(200,Math.floor(Number(maxFields)||100))))throw new RangeError("The preview is limited to 100 form fields.");
 const seen=new Set();
 for(const label of labels){if(label.length>120)throw new RangeError("Form field labels must be 120 characters or fewer.");if(SENSITIVE.test(label))throw new TypeError("Credential and payment fields are not supported in preview mode.");const key=normalize(label);if(seen.has(key))throw new TypeError("Duplicate form field label: "+label);seen.add(key);}
 let values;try{values=JSON.parse(String(valuesJson??""));}catch{throw new TypeError("Values must be valid JSON.");}
 if(!values||typeof values!=="object"||Array.isArray(values))throw new TypeError("Values must be a flat JSON object keyed by form field label.");
 const entries=Object.entries(values),maxLength=Math.max(1,Math.min(20000,Math.floor(Number(maxValueLength)||5000)));
 for(const [key,value] of entries){if(!key.trim()||["__proto__","prototype","constructor"].includes(key))throw new TypeError("Invalid value key.");if(SENSITIVE.test(key))throw new TypeError("Credential and payment values are not supported in preview mode.");if(!["string","number","boolean"].includes(typeof value)||!Number.isFinite(typeof value==="number"?value:0))throw new TypeError("Each preview value must be a string, finite number or boolean.");if(String(value).length>maxLength)throw new RangeError("A preview value exceeds the allowed length.");}
 const byKey=new Map(entries.map(([key,value])=>[normalize(key),{key,value}]));
 const fields=labels.map(label=>{const match=byKey.get(normalize(label));return{label,matched:!!match,value:match?String(match.value):"",sourceKey:match?.key??null};});
 const used=new Set(fields.filter(item=>item.matched).map(item=>normalize(item.sourceKey)));
 const unmatchedValues=entries.filter(([key])=>!used.has(normalize(key))).map(([key,value])=>({key,value:String(value)}));
 return{fields,matchedCount:fields.filter(item=>item.matched).length,missingFields:fields.filter(item=>!item.matched).map(item=>item.label),unmatchedValues,mode:"preview-only"};
}
