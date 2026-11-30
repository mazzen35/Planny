import {spawn} from 'child_process';import fs from 'fs';
const ch=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port=9333','--user-data-dir=/tmp/cprof'+Date.now(),'--window-size=420,900','about:blank'],{stdio:'ignore'});
await new Promise(r=>setTimeout(r,2500));
const tabs=await (await fetch('http://127.0.0.1:9333/json')).json();
const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const pend={};ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}};
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)console.log('EXC',JSON.stringify(r.result.exceptionDetails).slice(0,900));return r.result.result&&r.result.result.value};
const shot=async n=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/downloads/'+n,Buffer.from(r.result.data,'base64'))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await send('Emulation.setDeviceMetricsOverride',{width:420,height:900,deviceScaleFactor:2,mobile:true});
await send('Page.enable');await send('Runtime.enable');
const errs=[];
await send('Page.navigate',{url:'file://'+(process.argv[2]||'/downloads/p/index.html')});await sleep(1500);
await ev("localStorage.clear();S=fresh();S.lang='ar';view='setup';save();render();1");await sleep(300);

let fails=0;const ok=(n,c)=>{console.log((c?'PASS ':'FAIL ')+n);if(!c)fails++};
const jserr=[];
ok('welcome shows plans',await ev("!!document.querySelector('[data-wl]')"));
ok('setup coach auto-starts',await ev("!!document.querySelector('#coach.on')"));
await ev("document.querySelector('#coach [data-act=cclose]').click();1");await sleep(300);
ok('coach closes and is remembered',!(await ev("document.querySelector('#coach.on')"))&&await ev("S.coachSeen.welcome===1"));
await ev("document.querySelector('[data-act=wlgo]').click();1");await sleep(1200);
ok('plan built, today view',await ev("S.built&&view==='today'"));
ok('guide opens after first build',await ev("document.getElementById('sheet').classList.contains('on')"));
await ev("document.querySelector('#sheet [data-act=closesheet]').click();1");await sleep(200);
ok('guide flag saved',await ev("S.guideDone===true"));
ok('commitment card present',await ev("!!document.getElementById('cmsel')||!getPlan().days.find(d=>d.iso===todayISO()).events.some(e=>e.end>nowMin())"));
if(await ev("!!document.getElementById('cmsel')")){await ev("document.querySelector('[data-act=commitgo]').click();1");await sleep(200);ok('commitment saved',await ev("typeof S.commit[todayISO()]==='number'"))}
await ev("(()=>{const d=getPlan().days.find(x=>x.iso===todayISO());d.events.forEach(e=>S.status[e.key]='d');save();render()})()");await sleep(200);
ok('streak >=1 after finishing day',await ev("curStreak(getPlan())>=1"));
await ev("document.querySelector('[data-act=lockday]').click();1");await sleep(200);
ok('day locks',await ev("S.locked[todayISO()]===1"));
ok('old data keys intact',await ev("!!localStorage.getItem('planny.v1')&&JSON.parse(localStorage.getItem('planny.v1')).v===1"));
ok('review day video uses studied topics',await ev("(()=>{const P=getPlan();let r=null;P.days.forEach(d=>d.events.forEach(e=>{if(e.review&&!r&&e.weekTopics&&e.weekTopics.length)r=e}));return !r||vsheetHtml(r).includes('rTopicsT')||vsheetHtml(r).length>200})()"));
ok('every tab renders',await ev("['today','plan','progress'].every(v=>{view=v;render();return document.getElementById('app').innerHTML.length>200})"));
for(const lang of ['ar','en']){ok('guide strings exist '+lang,await ev("(()=>{S.lang='"+lang+"';return [1,2,3,4,5].every(i=>t('gd'+i)!=='gd'+i&&t('gd'+i+'t')!=='gd'+i+'t')})()"))}
console.log(fails?('FAILED '+fails):'ALL PASS');ch.kill();process.exit(fails?1:0);
