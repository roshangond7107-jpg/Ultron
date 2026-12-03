export const MAX_SCREEN_PREVIEW_BYTES=10*1024*1024;
const ALLOWED_SCREEN_IMAGE_TYPES=new Set(["image/png","image/jpeg","image/webp"]);
export function validateScreenPreviewFile(file){
 if(!file||typeof file!=="object")throw new TypeError("Choose a screenshot image file first.");
 const type=String(file.type||"").toLocaleLowerCase(),size=Number(file.size);
 if(!ALLOWED_SCREEN_IMAGE_TYPES.has(type))throw new TypeError("Choose a PNG, JPEG or WebP image.");
 if(!Number.isFinite(size)||size<=0)throw new TypeError("The selected image is empty or has an invalid size.");
 if(size>MAX_SCREEN_PREVIEW_BYTES)throw new RangeError("The screenshot preview is limited to 10 MB.");
 return{name:String(file.name||"Selected screenshot").slice(0,160),type,size};
}
export function validateScreenPreviewConsent(file,consented){
 const metadata=validateScreenPreviewFile(file);
 if(consented!==true)throw new Error("Explicitly opt in before previewing the selected screenshot.");
 return{...metadata,consented:true,mode:"local-preview-only",analysisPerformed:false,uploaded:false};
}
