'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),L=require('../app/lifecycle');
test('Memory retention is opt-in, bounded, and cancelled while hidden',()=>{
 let calls=0,id=0;const timers=new Map(),events={},doc={hidden:false,addEventListener:(k,f)=>events[k]=f,removeEventListener:k=>delete events[k]},win={PalmSystem:{keepAlive:v=>{assert.equal(v,true);calls++;}},setTimeout:f=>{timers.set(++id,f);return id;},clearTimeout:i=>timers.delete(i),addEventListener:(k,f)=>events[k]=f,removeEventListener:k=>delete events[k]};
 L.start(win,doc,false);assert.equal(calls,0);assert.equal(timers.size,0);
 const live=L.start(win,doc,true);assert.equal(calls,1);assert.equal(timers.size,2);doc.hidden=true;events.visibilitychange();assert.equal(timers.size,0);assert.equal(calls,1);doc.hidden=false;events.visibilitychange();assert.equal(calls,2);assert.equal(timers.size,2);live.stop();assert.equal(timers.size,0);
});
