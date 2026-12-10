(function(root){
 'use strict';
 // Optional memory retention. Never launches or brings an app to the foreground.
 function start(win,doc,enabled){var timers=[],stopped=false;
  function clear(){while(timers.length)win.clearTimeout(timers.pop());}
  function retain(){if(stopped||doc.hidden||!enabled)return;try{if(win.PalmSystem&&typeof win.PalmSystem.keepAlive==='function')win.PalmSystem.keepAlive(true);}catch(e){}}
  function visible(){clear();if(doc.hidden||!enabled||stopped)return;retain();timers.push(win.setTimeout(retain,3000),win.setTimeout(retain,10000));}
  if(enabled){doc.addEventListener('visibilitychange',visible);win.addEventListener('load',visible);win.addEventListener('pagehide',clear);visible();}
  return {stop:function(){stopped=true;clear();doc.removeEventListener('visibilitychange',visible);win.removeEventListener('load',visible);win.removeEventListener('pagehide',clear);}};
 }
 var api={start:start};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HomeLifecycle=api;
}(this));
