const tabs = await fetch('http://localhost:9223/json').then(r=>r.json());
const tab = tabs.find(t=>t.type==='page');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id=0; const pending=new Map();
function send(m,p){return new Promise(res=>{const i=++id;pending.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});}
ws.addEventListener('open', async () => {
  try {
    await send('Runtime.enable'); await send('Page.enable');
    await send('Page.navigate', {url: 'http://localhost:4173/login'});
    await new Promise(r=>setTimeout(r,3500));
    const url = await send('Runtime.evaluate',{expression:'location.href',returnByValue:true});
    const body = await send('Runtime.evaluate',{expression:'document.body.innerText.slice(0,400)',returnByValue:true});
    const shot = await send('Page.captureScreenshot', {format:'png'});
    const fs=await import('node:fs/promises');
    if (shot?.data) await fs.writeFile('probe-login2.png', Buffer.from(shot.data,'base64'));
    process.stdout.write('LOC='+url?.result?.value+'\n');
    process.stdout.write('BODY='+JSON.stringify(body?.result?.value)+'\n');
  } catch(e) { process.stdout.write('ERR='+e.message+'\n'); }
  finally { ws.close(); process.exit(0); }
});
ws.addEventListener('message', e => { const m=JSON.parse(e.data); if(m.id&&pending.has(m.id)){pending.get(m.id)(m.result||m.error);pending.delete(m.id);} });
ws.addEventListener('error', e => { process.stdout.write('WS_ERR='+e.message+'\n'); process.exit(1); });
setTimeout(()=>{process.stdout.write('TIMEOUT\n');process.exit(0);}, 15000);
