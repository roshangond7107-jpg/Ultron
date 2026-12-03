const PROVIDERS=Object.freeze({
 google:"https://www.google.com/search?q=",
 bing:"https://www.bing.com/search?q=",
 duckduckgo:"https://duckduckgo.com/?q=",
 brave:"https://search.brave.com/search?q="
});
export const BROWSER_SEARCH_PROVIDERS=Object.freeze(Object.keys(PROVIDERS));
export function buildBrowserSearchUrl(provider,query){
 const engine=String(provider??"").trim().toLocaleLowerCase(),text=String(query??"").trim();
 if(!Object.hasOwn(PROVIDERS,engine))throw new TypeError("Choose a supported search provider.");
 if(!text)throw new TypeError("Enter a web search query.");
 if(text.length>200)throw new RangeError("Web search queries are limited to 200 characters.");
 return PROVIDERS[engine]+encodeURIComponent(text);
}
