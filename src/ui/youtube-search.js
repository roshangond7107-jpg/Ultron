const VIDEO_ID=/^[A-Za-z0-9_-]{11}$/;
export function buildYouTubeSearchUrl(query){
 const text=String(query??"").trim();
 if(!text)throw new TypeError("Enter a YouTube search query.");
 if(text.length>200)throw new RangeError("YouTube search queries are limited to 200 characters.");
 return"https://www.youtube.com/results?search_query="+encodeURIComponent(text);
}
export function parseYouTubeVideoUrl(value){
 let url;try{url=new URL(String(value??""));}catch{throw new TypeError("Paste a valid YouTube video URL.");}
 if(url.protocol!=="https:")throw new TypeError("Only secure YouTube video URLs are accepted.");
 const host=url.hostname.toLocaleLowerCase();if(!["youtube.com","www.youtube.com","m.youtube.com","youtu.be"].includes(host))throw new TypeError("Only youtube.com or youtu.be video links are accepted.");
 const id=host==="youtu.be"?url.pathname.split("/").filter(Boolean)[0]:url.searchParams.get("v");
 if(!id||!VIDEO_ID.test(id))throw new TypeError("The link does not contain a valid YouTube video ID.");
 return{id,url:"https://www.youtube.com/watch?v="+id};
}
export function addSelectedYouTubeVideo(items,{url,title=""}={}){
 if(!Array.isArray(items))throw new TypeError("Selected videos must be an array.");
 if(items.length>=20)throw new RangeError("You can keep up to 20 selected videos.");
 const parsed=parseYouTubeVideoUrl(url);if(items.some(item=>item.id===parsed.id))throw new TypeError("This video is already selected.");
 const label=String(title??"").trim().slice(0,100)||"Selected video "+parsed.id;
 return[...items,{...parsed,title:label}];
}
