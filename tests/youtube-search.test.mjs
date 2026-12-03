import test from "node:test";
import assert from "node:assert/strict";
import { addSelectedYouTubeVideo, buildYouTubeSearchUrl, parseYouTubeVideoUrl } from "../src/ui/youtube-search.js";

test("builds a safe official YouTube search URL",()=>{
 assert.equal(buildYouTubeSearchUrl("NEET biology respiration"),"https://www.youtube.com/results?search_query=NEET%20biology%20respiration");
 assert.throws(()=>buildYouTubeSearchUrl(" "),/Enter a YouTube/);
 assert.throws(()=>buildYouTubeSearchUrl("x".repeat(201)),/200 characters/);
});

test("parses official watch and short links only",()=>{
 assert.deepEqual(parseYouTubeVideoUrl("https://www.youtube.com/watch?v=abcdefghijk"),{id:"abcdefghijk",url:"https://www.youtube.com/watch?v=abcdefghijk"});
 assert.equal(parseYouTubeVideoUrl("https://youtu.be/abcdefghijk").id,"abcdefghijk");
 assert.throws(()=>parseYouTubeVideoUrl("https://example.com/watch?v=abcdefghijk"),/Only youtube.com/);
 assert.throws(()=>parseYouTubeVideoUrl("http://youtube.com/watch?v=abcdefghijk"),/secure/);
 assert.throws(()=>parseYouTubeVideoUrl("https://youtube.com/results?search_query=test"),/valid YouTube video ID/);
});

test("adds selected results without duplicates or mutation",()=>{
 const original=[];const first=addSelectedYouTubeVideo(original,{url:"https://youtu.be/abcdefghijk",title:"Biology lesson"});assert.deepEqual(original,[]);
 assert.equal(first[0].title,"Biology lesson");
 assert.throws(()=>addSelectedYouTubeVideo(first,{url:"https://youtube.com/watch?v=abcdefghijk"}),/already selected/);
 let many=[];for(let i=0;i<20;i++)many=addSelectedYouTubeVideo(many,{url:"https://youtube.com/watch?v=video"+String(i).padStart(6,"0")});assert.equal(many.length,20);assert.throws(()=>addSelectedYouTubeVideo(many,{url:"https://youtube.com/watch?v=video999999"}),/up to 20/);
});

test("accepts common official Shorts, embed and live video links",()=>{
 assert.equal(parseYouTubeVideoUrl("https://www.youtube.com/shorts/abcdefghijk").id,"abcdefghijk");
 assert.equal(parseYouTubeVideoUrl("https://www.youtube.com/embed/abcdefghijk").id,"abcdefghijk");
 assert.equal(parseYouTubeVideoUrl("https://www.youtube.com/live/abcdefghijk").id,"abcdefghijk");
});
test("rejects deceptive or noncanonical YouTube URLs",()=>{
 assert.throws(()=>parseYouTubeVideoUrl("https://youtube.com.evil.example/watch?v=abcdefghijk"),/Only youtube.com/);
 assert.throws(()=>parseYouTubeVideoUrl("https://youtube.com:8443/watch?v=abcdefghijk"),/custom ports/);
 assert.throws(()=>parseYouTubeVideoUrl("https://user:pass@youtube.com/watch?v=abcdefghijk"),/credentials/);
 assert.throws(()=>parseYouTubeVideoUrl("https://youtube.com/shorts/abcdefghijk/extra"),/valid YouTube video ID/);
});
