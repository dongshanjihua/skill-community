const tabs = await fetch('http://localhost:9223/json').then(r=>r.json());
const tab = tabs.find(t=>t.type==='page');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id=0; const pending=new Map();
function send(m,p){return new Promise(res=>{const i=++id;pending.set(i,res);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});}
ws.addEventListener('open',async()=>{
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate',{url:'http://localhost:4173/login'});
  await new Promise(r=>setTimeout(r,2500));
  const body = await send('Runtime.evaluate',{expression:'document.body.innerText.slice(0,500)',returnByValue:true});
  console.log('BODY:', JSON.stringify(body?.result?.value));
  const btns = await send('Runtime.evaluate',{expression:'Array.from(document.querySelectorAll("button,a,[role=button]")).map(b=>b.textContent.trim().slice(0,20)).filter(Boolean).slice(0,15)',returnByValue:true});
  console.log('BUTTONS:', JSON.stringify(btns?.result?.value));
  const inputs = await send('Runtime.evaluate',{expression:'Array.from(document.querySelectorAll("input,textarea")).map(i=>i.placeholder||i.type||i.name)',returnByValue:true});
  console.log('INPUTS:', JSON.stringify(inputs?.result?.value));
  ws.close(); process.exit(0);
});
