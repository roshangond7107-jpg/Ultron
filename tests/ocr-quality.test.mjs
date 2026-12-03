import test from "node:test";
import assert from "node:assert/strict";
import { assessOcrQuality, normalizeOcrProgress } from "../src/study/ocr-quality.js";
test("normalizes OCR progress into a bounded percentage",()=>{assert.deepEqual(normalizeOcrProgress({status:"recognizing text",progress:0.5}),{status:"recognizing text",progress:0.5,percent:50});assert.equal(normalizeOcrProgress({progress:4}).percent,100);assert.equal(normalizeOcrProgress({progress:-1}).percent,0);});
test("reports high-confidence OCR with character and word counts",()=>{assert.deepEqual(assessOcrQuality({text:"The mitochondrion produces ATP.",confidence:91.4}),{score:91,label:"High",characterCount:31,wordCount:4,warnings:[]});});
test("flags low-confidence recognition and very short text",()=>{const result=assessOcrQuality({text:"ATP",confidence:40});assert.equal(result.label,"Low");assert.ok(result.warnings.some(x=>x.includes("Low recognition")));assert.ok(result.warnings.some(x=>x.includes("Very little")));});
test("does not invent a score when Tesseract supplies no confidence",()=>{const result=assessOcrQuality({text:"Recognized text",confidence:null});assert.equal(result.score,null);assert.equal(result.label,"Unrated");});
test("handles empty OCR output without claiming a quality score",()=>{const result=assessOcrQuality({text:"",confidence:null});assert.equal(result.score,null);assert.ok(result.warnings[0].includes("No readable text"));});
