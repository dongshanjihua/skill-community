const tabs = await fetch('http://localhost:9223/json').then(r=>r.json());
const tab = tabs.find(t=>t.type==='page');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id=0; const pending=new Map();
function send(m,p){return new Promise(res=>{const i=++id;pending.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});}
ws.addEventListener('open', async () => {
  try {
    await send('Runtime.enable'); await send('Page.enable');
    // 清空 storage + IndexedDB，再导航
    await send('Runtime.evaluate',{expression:'try{localStorage.clear();sessionStorage.clear()}catch(e){};1',returnByValue:true});
    await send('Page.navigate',{url:'http://localhost:4173/login'});
    await new Promise(r=>setTimeout(r,4500));
    const url = await send('Runtime.evaluate',{expression:'location.href',returnByValue:true});
    const body = await send('Runtime.evaluate',{expression:'document.body.innerText.slice(0,300)',returnByValue:true});
    process.stdout.write('LOC='+url?.result?.value+'\n');
    process.stdout.write('BODY='+JSON.stringify(body?.result?.value)+'\n');
  } catch(e) { process.stdout.write('ERR='+e.message+'\n'); }
  finally { ws.close(); process.exit(0); }
});
ws.addEventListener('message', e => { const m=JSON.parse(e.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m.result||m.error);pending.delete(m.id);} });
setTimeout(()=>process.exit(0), 15000);
