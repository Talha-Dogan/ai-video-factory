import assert from "node:assert/strict";
import {test} from "node:test";
import {buildLyricTimeline, wordProgress, lineCharProgress, lineAt, evenlySpaceWordsInLine} from "../lib/production/lyric-timeline";

const WORDS=[
  {word:"Hello",startTimeSec:0,endTimeSec:0.3},
  {word:"world.",startTimeSec:0.3,endTimeSec:0.6},
  {word:"This",startTimeSec:0.7,endTimeSec:0.85},
  {word:"is",startTimeSec:0.85,endTimeSec:0.95},
  {word:"a",startTimeSec:0.95,endTimeSec:1.0},
  {word:"test.",startTimeSec:1.0,endTimeSec:1.4},
];

test("buildLyricTimeline breaks lines on sentence-ending punctuation",()=>{
  const lines=buildLyricTimeline(WORDS);
  assert.equal(lines.length,2);
  assert.equal(lines[0]!.text,"Hello world.");
  assert.equal(lines[0]!.startTimeSec,0);
  assert.equal(lines[0]!.endTimeSec,0.6);
  assert.equal(lines[1]!.text,"This is a test.");
  assert.equal(lines[1]!.words.length,4);
  assert.equal(lines[1]!.words[0]!.index,0);
  assert.equal(lines[1]!.words[0]!.line,1);
});

test("buildLyricTimeline also breaks once a line would exceed maxCharsPerLine, never mid-word",()=>{
  const words=Array.from({length:10},(_,i)=>({word:"word"+i,startTimeSec:i,endTimeSec:i+0.5}));
  const lines=buildLyricTimeline(words,{maxCharsPerLine:12});
  assert.ok(lines.length>1);
  for(const line of lines)assert.ok(line.text.length<=12+"word9".length); // one overflow word max, never dropped
  // every input word appears exactly once, in order, across the lines
  const flat=lines.flatMap(l=>l.words.map(w=>w.word));
  assert.deepEqual(flat,words.map(w=>w.word));
});

test("buildLyricTimeline on an empty list returns no lines",()=>{
  assert.deepEqual(buildLyricTimeline([]),[]);
});

test("wordProgress is 0 before, 1 after, and linear across the word's real span",()=>{
  const w={word:"test",startTimeSec:1,endTimeSec:2};
  assert.equal(wordProgress(w,0.5),0);
  assert.equal(wordProgress(w,1),0);
  assert.equal(wordProgress(w,1.5),0.5);
  assert.equal(wordProgress(w,2),1);
  assert.equal(wordProgress(w,3),1);
});

test("lineCharProgress sweeps through the line's characters as each word completes",()=>{
  const [line]=buildLyricTimeline([WORDS[0]!,WORDS[1]!]);
  assert.equal(lineCharProgress(line!,0),0);
  assert.equal(lineCharProgress(line!,0.15),2.5); // halfway through "Hello" (5 chars)
  assert.equal(lineCharProgress(line!,0.3),6); // "Hello" + the joining space
  assert.equal(lineCharProgress(line!,0.6),line!.text.length);
});

test("lineAt finds the line spoken at t, or null in a gap",()=>{
  const lines=buildLyricTimeline(WORDS);
  assert.equal(lineAt(lines,0.1),lines[0]);
  assert.equal(lineAt(lines,0.65),null); // the 0.6-0.7 gap between lines
  assert.equal(lineAt(lines,0.8),lines[1]);
  assert.equal(lineAt(lines,5),null);
});

test("evenlySpaceWordsInLine splits a manual line span proportionally by word length",()=>{
  const words=evenlySpaceWordsInLine("a bb ccc",0,0.6);
  assert.equal(words.length,3);
  assert.ok(Math.abs(words[0]!.endTimeSec-words[0]!.startTimeSec-0.1)<1e-9);
  assert.ok(Math.abs(words[1]!.endTimeSec-words[1]!.startTimeSec-0.2)<1e-9);
  assert.ok(Math.abs(words[2]!.endTimeSec-words[2]!.startTimeSec-0.3)<1e-9);
  assert.equal(words[0]!.startTimeSec,0);
  assert.ok(Math.abs(words.at(-1)!.endTimeSec-0.6)<1e-9);
  assert.deepEqual(evenlySpaceWordsInLine("",0,1),[]);
  assert.throws(()=>evenlySpaceWordsInLine("a b",1,1));
  assert.throws(()=>evenlySpaceWordsInLine("a b",1,0));
});
