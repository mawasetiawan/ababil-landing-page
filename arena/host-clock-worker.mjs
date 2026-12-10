let timer=null;self.onmessage=e=>{if(timer!==null)clearInterval(timer);const ms=Math.max(25,Math.min(100,Number(e.data?.interval)||50));timer=setInterval(()=>self.postMessage(1),ms)};
