// A worker clock is independent of main-thread interval throttling where supported.
// Incoming RTDB events also wake simulation; no browser API guarantees execution in a frozen tab.
export function createHostClock(pulse,{interval=50,WorkerClass=globalThis.Worker,setTimer=globalThis.setInterval,clearTimer=globalThis.clearInterval,monotonic=()=>performance.now(),workerUrl=new URL('./host-clock-worker.mjs?v=0.2.3',import.meta.url)}={}){
 let closed=false,last=monotonic(),worker=null;
 function wake(source='event'){if(closed)return false;const t=monotonic(),elapsed=t-last;if(elapsed<25)return false;last=t;pulse(elapsed/1000,t,source);return true}
 const timer=setTimer(()=>wake('timer'),interval);
 try{if(WorkerClass){worker=new WorkerClass(workerUrl,{type:'module'});worker.onmessage=()=>wake('worker');worker.onerror=()=>{worker?.terminate();worker=null};worker.postMessage({interval})}}catch{worker=null}
 return {wake,stop(){if(closed)return;closed=true;clearTimer(timer);worker?.terminate();worker=null},get workerActive(){return !!worker}}
}
