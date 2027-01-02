// The relay on its own, and the game's connection to it.   in this folder: npm install, npm run dev, and in a second window npm test
const WS=require('ws');const A='http://127.0.0.1:8787',O='http://localhost:8123';let ok=0,bad=0;const check=(n,c,x)=>{c?ok++:(bad++,console.log('FAIL',n,x))},nap=ms=>new Promise(r=>setTimeout(r,ms));
const con=(path,origin=O)=>new Promise(r=>{const w=new WS(A.replace('http','ws')+path,{origin});w.got=[];w.on('message',d=>w.got.push(String(d)));w.on('open',()=>r(w));w.on('unexpected-response',(q,s)=>r(s.statusCode));w.on('error',()=>{});w.on('close',c=>{w.code=c})});
(async()=>{
check('other sites',await con('/r/ABCD?id=aaaaaa1','https://evil.example')===403);check('bad code',await con('/r/ab?id=aaaaaa1')===404);check('bad id',await con('/r/ABCD?id=a b')===404);
const c='QWRT',a=await con(`/r/${c}?id=aaaaaa1`),b=await con(`/r/${c}?id=bbbbbb1`),z=await con(`/r/QWRZ?id=zzzzzz1`);await nap(200);check('count',a.got[0]==='!0'&&b.got[0]==='!1');
a.send('{"x":1}');await nap(200);check('passes on',b.got[1]==='aaaaaa1 {"x":1}'&&a.got.length===1&&z.got.length===1,b.got);
const a2=await con(`/r/${c}?id=aaaaaa1`);await nap(300);check('same id again: old one closed, nobody told',a.code===4000&&!b.got.includes('aaaaaa1')&&a2.got[0]==='!1',[a.code,b.got,a2.got]);a2.send('hi');await nap(200);check('goes on',b.got.at(-1)==='aaaaaa1 hi');
a2.terminate();await nap(500);check('left',b.got.at(-1)==='aaaaaa1',b.got);
b.send('x'.repeat(7000));await nap(300);check('too big',b.code===1009,b.code);
const many=[];for(let i=0;i<8;i++)many.push(await con(`/r/QFUL?id=ffffff${i}`));check('full',await con('/r/QFUL?id=ffffff9')===409);many[0].got=[];for(let i=0;i<100;i++)many[1].send('m'+i);await nap(400);check('flood thinned',many[0].got.length===60,many[0].got.length);for(let i=0;i<150;i++)many[1].send('m');await nap(400);check('flood cut',many[1].code===1008,many[1].code);many.forEach(w=>w.terminate());z.terminate();
// the game's side
const ears=[];global.document={hidden:false,addEventListener:(k,f)=>ears.push(f),removeEventListener:(k,f)=>ears.splice(ears.indexOf(f),1)};global.location={search:'?net='+A,hostname:'localhost'};const socks=[];global.WebSocket=class extends WS{constructor(u){super(u,{origin:O});this.on('error',()=>{});socks.push(this)}};
const N=require('../crawl/net.js');check('offered',N.offered());const p=await N.open('MNPQ'),q=await N.open('MNPQ'),in1=[],left=[];q.onmsg=(f,m)=>in1.push(m);q.onleft=f=>left.push(f);check('others',p.others===0&&q.others===1);p.send({n:1});await nap(200);check('send',in1[0]&&in1[0].n===1);
socks[0].terminate();await nap(100);p.send({n:2});await nap(1500);p.send({n:3});await nap(200);check('line breaks and returns',in1.at(-1).n===3&&p.lost===1,JSON.stringify([in1,p.lost]));
document.hidden=true;ears.forEach(f=>f());await nap(3200);document.hidden=false;ears.forEach(f=>f());await nap(600);p.send({n:4});await nap(200);check('unlock: new line',in1.at(-1).n===4,JSON.stringify(in1));check('no false goodbye after unlock',left.length===1,left);
p.close();await nap(300);check('goodbye',left.length===2);q.close();await nap(1500);check('closed stays closed',socks.every(s=>s.readyState===3)&&!ears.length);
global.location={search:'?net=http://127.0.0.1:9',hostname:'localhost'};delete require.cache[require.resolve('../crawl/net.js')];const t=Date.now(),n=await require('../crawl/net.js').open('ABCD');check('no relay: says so',n===null&&Date.now()-t<9000,Date.now()-t);
console.log(ok+' passed, '+bad+' failed');process.exit(bad?1:0)})();
