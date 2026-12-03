import test from "node:test";
import assert from "node:assert/strict";
import { BROWSER_SEARCH_PROVIDERS, buildBrowserSearchUrl } from "../src/ui/browser-search.js";

test("supports the four selectable search providers",()=>{
 assert.deepEqual(BROWSER_SEARCH_PROVIDERS,["google","bing","duckduckgo","brave"]);
 assert.equal(buildBrowserSearchUrl("google","NEET biology"),"https://www.google.com/search?q=NEET%20biology");
 assert.equal(buildBrowserSearchUrl("bing","ATP synthesis"),"https://www.bing.com/search?q=ATP%20synthesis");
 assert.equal(buildBrowserSearchUrl("duckduckgo","photosynthesis"),"https://duckduckgo.com/?q=photosynthesis");
 assert.equal(buildBrowserSearchUrl("brave","nephron"),"https://search.brave.com/search?q=nephron");
});

test("rejects unsupported providers, empty queries and oversized input",()=>{
 assert.throws(()=>buildBrowserSearchUrl("unknown","test"),/supported search provider/);
 assert.throws(()=>buildBrowserSearchUrl("google"," "),/Enter a web search query/);
 assert.throws(()=>buildBrowserSearchUrl("bing","x".repeat(201)),/200 characters/);
});
