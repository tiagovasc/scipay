import {icon,coin,token,landscape} from './art.js';

const $=id=>document.getElementById(id);
const card=$('card'), modal=$('modal'), paint=landscape();
const now=()=>Math.floor(Date.now()/1000);
const sample='8.25000000';
let config,step=1,amount=sample,invoice=null,quote=null,live=false,wallet='',serial=0,scan=0;
let working=false,finished=false,progress=0,historyError=false;
const stages=['Invoice','Wallet','Review','Pay'];
const operations=['Approve USDC','Bridge to Solana','Buy exact SCI','Send to Sci-Net'];
const feeLimit=100000000000000000n;
const costLimit=4100000;
const el=(s,fn)=>{const a=$(s);if(a)a.onclick=fn};
const padded=(value,k)=>{const s=String(value).padStart(k+1,'0');return s.slice(0,-k)+'.'+s.slice(-k)};
const sci=v=>padded(v,8);
const money=n=>padded(n,6).replace(/(\.\d{2,}?)0+$/,'$1');
const short=s=>s.slice(0,5)+'…'+s.slice(-5);
const row=(label,value)=>'<div class="detail"><span>'+label+'</span><strong>'+value+'</strong></div>';
const primary=(text,id='next',arrow=true)=>'<button class="primary" id="'+id+'">'+text+(arrow?icon('right'):'' )+'</button>';
const action=(text,pic,id)=>'<button id="'+id+'" class="sub">'+icon(pic,17)+text+'</button>';
const errorBox='<div class="error" id="error" role="alert"></div>';
const timer=()=>invoice?'<span class="clock" id="clock" title="Time to checkout cutoff"></span>':'';
const tokenRow=(name,value)=>'<div class="tile between">'+token(name)+'<strong class="amount">'+value+'</strong></div>';
const back='<button class="bare" aria-label="Previous step" id="back">'+icon('back')+'</button>';
const title=(text,right='',showBack=true)=>'<div class="title between"><div class="row">'+(showBack?back:'')+'<h1 id="heading" tabindex="-1">'+text+'</h1></div>'+right+'</div>';
async function api(url,data){
  const init=data===undefined?{}:{method:'POST',headers:{'Content-Type':data instanceof Blob?data.type:'application/json'},body:data instanceof Blob?data:JSON.stringify(data)};
  const response=await fetch('/api/'+url,init);
  if(response.status===413)throw Error('Use an image smaller than 5 MB.');
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error('Local server unavailable.');
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'Unable to complete the preview.');
  return result;
}
function units(value){
  if(!/^\d{1,3}(?:\.\d{1,8})?$/.test(value))return 0;
  const [whole,fraction='']=value.split('.');
  return Number(whole+fraction.padEnd(8,'0'));
}
function demoQuote(){
  const n=units(amount);
  if(!n)return null;
  return {cost:Math.ceil(n*46/10000)+20000,gas:'40100000000000000',fee:20000,until:Infinity};
}
function blocked(){
  if(invoice&&now()>=invoice.ends)return 'Invoice expired. Import a new QR.';
  if(!units(amount))return 'Enter a positive SCI amount with up to 8 decimals.';
  if(!quote)return 'Get an estimate before continuing.';
  if(quote.until<=now())return 'Price expired. Refresh the estimate.';
  if(quote.cost>costLimit)return 'Over the 4.10 USDC limit.';
  if(BigInt(quote.gas)>feeLimit)return 'Gas estimate exceeds 0.10 POL.';
  return '';
}
function setProgress(){
  $('progress').setAttribute('aria-label', finished?'All four steps complete':'Step '+step+' of 4');
  $('progress').innerHTML=stages.map((s,i)=>{
    const done=finished||i+1<step,active=i+1===step&&!finished;
    return '<li class="'+(done?'passed':active?'current':'')+'"'+(active?' aria-current="step"':'')+'><b>'+
      (done?icon('check',16):i+1)+'</b>'+s+'</li>';
  }).join('');
}
function tick(){
  if(working||finished)return;
  if($('clock')&&invoice){
    const t=Math.max(0,invoice.ends-now());
    $('clock').innerHTML=icon('clock',15)+Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
    $('clock').classList.toggle('danger',t<90);
    if(!t&&step!==1){step=1;render();return}
  }
  if(invoice&&invoice.ends<=now()&&$('next')){
    if(!$('next').textContent.includes('Import'))updateNumbers();
    return;
  }
  if(!quote||!live||!$('validity'))return;
  const time=Math.max(0,quote.until-now());
  $('validity').textContent=time?time+'s':'Expired';
  if(!time&&step!==1){step=1;render();return}
  if(!time&&step===1){quote=null;updateNumbers()}
}
function frame(html){
  setProgress();
  card.innerHTML='<div class="view">'+html+'</div>';
  $('safety').innerHTML=icon('shield',16)+'Demo only · No funds will move';
  el('back',()=>{step--;render()});
  tick();
}
function render(){
  const first=!$('heading');
  serial++;
  if(step===1)form();
  else if(step===2)walletScreen();
  else if(step===3)review();
  else if(finished)receipt();
  else runScreen();
  if(!first&&!modal.open)$('heading').focus({preventScroll:true});
}
function form(){
  const recipient=invoice?'<div class="between hint"><span class="tag">'+icon('check',15)+'Sci-Net QR matched</span>'+timer()+'</div>':'';
  frame(title('Pay SCI',action(invoice?'Change QR':'Import QR','qr','import'),false)+recipient+
    '<div class="box"><div class="betweenLabel"><span class="label">You pay</span><span class="minor" id="mode"></span></div>'+
    '<div class="between"><output class="amount" id="cost" for="amount"></output>'+token('USDC')+'</div></div>'+
    '<div class="join"><span>'+icon('down',20)+'</span></div>'+
    '<div class="box"><label for="amount">Sci-Net receives '+(invoice?icon('lock',14):icon('edit',14))+'</label>'+
    '<div class="between"><input aria-label="Exact SCI amount" class="amount" id="amount" inputmode="decimal" autocomplete="off" placeholder="0.00000000" '+(invoice?'readonly':'')+'>'+token('SCI')+'</div></div>'+
    '<button class="quote" id="expand" aria-controls="details" aria-expanded="false"><span id="rate"></span><span id="gas"></span></button>'+
    '<div id="details" class="details" hidden></div>'+errorBox+primary('Continue')+
    (invoice?'<button class="clearInvoice" id="clearInvoice">Return to sample</button>':''));
  el('clearInvoice',reset);
  $('amount').value=amount;
  $('amount').oninput=e=>{
    serial++;amount=e.target.value.trim().replace(',','.');
    quote=null;updateNumbers();
  };
  $('amount').onfocus=e=>{if(!invoice)e.target.select()};
  $('amount').onblur=()=>{if(!invoice&&units(amount))$('amount').value=amount=sci(units(amount))};
  $('amount').onkeydown=e=>{if(e.key==='Enter')$('next').click()};
  el('import',importQR);
  el('expand',()=>{
    $('details').hidden=!$('details').hidden;
    $('expand').setAttribute('aria-expanded',String(!$('details').hidden));
  });
  el('next',async()=>{
    if(invoice&&invoice.ends<=now()){importQR();return}
    if(live&&(!quote||now()>=quote.until)){await fetchPrice();return}
    if(blocked())return;
    amount=sci(units(amount));step=2;render();
  });
  updateNumbers();
}
function updateNumbers(){
  if(!live)quote=demoQuote();
  const expired=invoice&&now()>=invoice.ends;
  $('mode').innerHTML=live?'<span id="validity"></span> Live estimate':'<button id="samplePrice" title="Price settings">Sample price '+icon('expand',13)+'</button>';
  el('samplePrice',settings);
  $('cost').textContent=quote?money(quote.cost):'—';
  $('rate').textContent=quote?'1 SCI ≈ '+((quote.cost-quote.fee)*100/units(amount)).toFixed(4)+' USDC':'Price details';
  $('gas').innerHTML=(quote?icon('gas',15)+' '+(Number(quote.gas)/1e18).toFixed(4)+' POL':'')+icon('expand',15);
  $('details').innerHTML=(quote?row('Relay fee included',money(quote.fee)+' USDC'):'')+row('USDC limit','4.10 USDC')+row('Gas budget','0.10 POL')+
    '<div class="line"></div>'+row('Recipient','Sci-Net · '+short(config.payee))+
    '<button class="sub" id="addresses">Check addresses</button>';
  el('addresses',addresses);
  const get=live&&units(amount)&&(!quote||quote.until<=now());
  $('error').textContent=get&&!expired?'':blocked();
  $('next').disabled=!expired&&!get&&Boolean(blocked());
  $('next').innerHTML=(expired?'Import new QR':get?'Get live estimate':'Choose wallet')+icon('right');
  if(invoice&&expired)$('clock').classList.add('danger');
}
async function fetchPrice(){
  const key=++serial;
  $('next').disabled=true;$('next').textContent='Checking price…';
  try{
    const result=await api('estimate',{amount});
    if(key!==serial)return;
    quote=result;updateNumbers();tick();
  }catch(e){if(serial===key){quote=null;updateNumbers();$('error').textContent=e.message}}
}
function walletScreen(){
  frame(title('Choose wallet',timer())+'<p>Preview the Polygon payment with a sample wallet.</p>'+
    '<div class="list">'+['Rabby','Browser wallet'].map((name,i)=>
      '<button class="walletChoice" id="wallet'+i+'"><span class="avatar">'+icon(i?'wallet':'shield',24)+'</span><span>'+name+'<small>Simulated · Polygon</small></span>'+icon('next',18)+'</button>').join('')+
    '</div>'+row('You pay',money(quote.cost)+' USDC')+row('Sci-Net receives',amount+' SCI')+validity());
  ['Rabby','Browser wallet'].forEach((name,i)=>el('wallet'+i,()=>{wallet=name;step=3;render()}));
}
function validity(){return live?'<p class="hint">Estimate valid for <span id="validity"></span></p>':''}
function review(){
  frame(title('Review payment',timer())+tokenRow('USDC',money(quote.cost))+tokenRow('SCI',amount)+
    '<div class="between route"><span class="row">'+coin('Polygon',22)+'Polygon</span>'+icon('right',16)+'<span>Relay</span>'+
    icon('right',16)+'<span class="row">'+coin('Solana',22)+'Solana</span></div>'+
    row('Wallet',wallet+' · Demo')+row('Gas estimate',(Number(quote.gas)/1e18).toFixed(5)+' POL')+
    row('Relay fee included',money(quote.fee)+' USDC')+
    '<div class="between detail"><span>Recipient</span><button id="recipient">Sci-Net · '+short(config.payee)+icon('next',14)+'</button></div>'+
    '<p class="hint">'+(invoice?'QR matched · Check the exact amount.':'Sample invoice · '+(live?'Live estimate':'Sample prices'))+'</p>'+validity()+
    primary('Simulate payment'));
  el('recipient',addresses);
  el('next',()=>{
    if(blocked()){step=1;render();return}
    working=true;step=4;progress=0;render();simulate();
  });
}
function runScreen(){
  frame(title('Simulating payment','<span class="tag">Demo</span>',false)+
    '<div role="status" id="ops"></div><p class="hint">No signatures or wallet requests.</p>');
  paintOps();
}
function paintOps(){
  $('ops').innerHTML=operations.map((label,i)=>
    '<div class="op row '+(i<progress?'done':i===progress?'active':'')+'">'+
    icon(i<progress?'check':i===progress?'refresh':'clock',18)+'<strong>'+label+'</strong><small>'+
    (i<progress?'Simulated':i===progress?'Previewing':'Waiting')+'</small></div>').join('');
}
async function simulate(){
  const id=crypto.randomUUID().replaceAll('-','');
  for(let i=1;i<=4;i++){
    await new Promise(resolve=>setTimeout(resolve,matchMedia('(prefers-reduced-motion: reduce)').matches?120:670));
    if(invoice&&invoice.ends<=now()){working=false;step=1;render();return}
    progress=i;paintOps();
  }
  try{await api('activity',{id,amount,cost:quote.cost})}catch{historyError=true}
  finished=true;working=false;render();
}
function receipt(){
  frame('<div class="center"><div class="heroIcon">'+icon('check',40)+'</div><h1 id="heading">Preview complete</h1>'+
    '<p>No tokens sent. No invoice paid.</p></div><div class="receipt">'+row('Payment',money(quote.cost)+' USDC')+
    row('Output',amount+' SCI')+row('Recipient','Sci-Net')+'</div>'+(historyError?'<p>Could not save this preview.</p>':'')+primary('Start over'));
  el('next',reset);
}
function reset(){
  if(working)return;
  step=1;amount=sample;invoice=null;quote=null;finished=false;historyError=false;wallet='';render();
}
function openDialog(name,body){
  modal.innerHTML='<div class="between title"><h2 id="dialogTitle">'+name+'</h2><button class="bare" id="close" aria-label="Close">'+icon('close')+'</button></div>'+body;
  el('close',()=>modal.close());
  if(!modal.open)modal.showModal();
}
modal.onclose=()=>{scan++};
modal.onclick=e=>{if(e.target===modal&&e.clientX!==0){
  const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
}};
function addresses(){
  openDialog('Payment addresses','<div class="tile"><small>Sci-Net · Solana</small><code>'+config.payee+
    '</code></div><div class="tile"><small>SCI mint</small><code>'+config.mint+'</code></div>');
}
function importQR(){
  if(working)return;
  openDialog('Import invoice','<button class="drop" id="upload">'+icon('qr',41)+'Paste or choose a QR<small>PNG or JPG · Stays on this device</small></button>'+
    '<p class="hint" id="match" role="status">The QR contains the recipient and token only.</p>'+
    '<div class="form"><label>Exact SCI amount<input id="exact" inputmode="decimal" placeholder="0.00000000" autocomplete="off"></label>'+
    '<label>When the invoice appeared<input id="issued" type="time" step="1"></label></div>'+
    '<p class="hint">Local time · Checkout stops 30 seconds early.</p><div id="issue" class="error" role="alert"></div>'+
    primary('Use invoice','use'));
  $('use').disabled=true;el('upload',()=>$('file').click());
}
async function scanFile(file){
  if(!file||working)return;
  if(!$('upload'))importQR();
  const key=++scan;
  $('use').disabled=true;$('match').textContent='Checking QR…';$('issue').textContent='';
  $('upload').innerHTML=icon('qr',36)+'Choose another QR';
  try{
    if(file.size>5000000)throw Error('Use a screenshot under 5 MB.');
    await api('qr',file);
    if(key!==scan||!modal.open||!$('upload'))return;
    $('match').textContent='Sci-Net recipient and SCI mint matched.';
    $('upload').innerHTML=icon('check',32)+'QR verified · Replace';
    $('exact').focus();$('use').disabled=false;
    el('use',()=>{
      const n=units($('exact').value.trim().replace(',','.')),time=$('issued').value;
      if(!n||!time){$('issue').textContent='Enter the exact SCI amount and original time.';return}
      const start=new Date();start.setHours(0,0,0,0);start.setHours(...time.split(':').map(Number));
      if(start>Date.now())start.setDate(start.getDate()-1);
      const ends=Math.floor(start.getTime()/1000)+450;
      if(ends<=now()){$('issue').textContent='Expired. Use a fresh invoice.';return}
      invoice={ends};amount=sci(n);quote=null;step=1;finished=false;modal.close();render();
    });
  }catch(e){
    if(key===scan&&$('issue')){$('match').textContent='';$('issue').textContent=e.message}
  }
}
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';scanFile(f)};
for(const name of ['paste','drop','dragover'])document.addEventListener(name,e=>{
  if(name==='dragover'){e.preventDefault();return}
  const files=(e.clipboardData||e.dataTransfer)?.files;
  if(!files?.length)return;
  e.preventDefault();if(working)return;
  if(!modal.open||!$('upload'))importQR();
  scanFile(files[0]);
});
function settings(){
  openDialog('Settings','<label class="switchRow"><span>Live estimates<small>Share the amount with Raydium and Relay.</small></span>'+
    '<input type="checkbox" id="live" '+(live?'checked':'')+'></label><div class="line"></div>'+
    row('USDC limit','4.10 USDC')+row('Gas budget','0.10 POL')+
    '<p class="hint">Preview limits only. No wallet access.</p>'+primary('Done','apply',false));
  $('live').disabled=working||finished;
  el('apply',()=>{
    const checked=$('live').checked;
    if(live!==checked&&!working&&!finished){live=checked;step=1;quote=null;render()}
    modal.close();
  });
}
function help(){
  openDialog('How it works',[
    ['Invoice','Use the sample or import a QR and enter the exact SCI amount.'],
    ['Wallet','Choose a simulated Polygon wallet.'],
    ['Review','Check the USDC estimate, gas and recipient.'],
    ['Pay','Preview the bridge, swap and direct SCI transfer.']
  ].map(([label,desc],i)=>'<div class="row tile"><span class="num">'+(i+1)+'</span><div><h3>'+label+'</h3><p>'+desc+'</p></div></div>').join('')+
    '<p>No wallet connection or real payment. The sample price is fictional.</p>');
}
async function activity(){
  openDialog('Activity','<p id="records">Loading previews…</p>');
  try{
    const rows=await api('activity');
    if(!$('records'))return;
    $('records').outerHTML=rows.length?'<p>Simulations on this device</p>'+rows.map(([t,n,c])=>
      '<div class="tile"><div class="between"><strong>'+money(c)+' USDC</strong>'+icon('right',16)+'<strong>'+sci(n)+' SCI</strong></div>'+
      '<div class="between"><small>'+new Date(t*1000).toLocaleString()+'</small><small>Demo</small></div></div>').join(''):
      '<div class="center"><div class="heroIcon">'+icon('history',34)+'</div><h3>No previews yet</h3><p>Completed simulations appear here.</p></div>';
  }catch{if($('records'))$('records').textContent='Unable to load activity.'}
}
function setTheme(theme){
  const light=theme==='light';
  document.documentElement.dataset.theme=theme;
  $('theme').innerHTML=icon(light?'moon':'sun');
  $('theme').setAttribute('aria-label','Switch to '+(light?'dark':'light')+' mode');
  paint();
}
$('activity').innerHTML=icon('history')+'Activity';
$('settings').innerHTML=icon('sliders');
$('help').innerHTML=icon('help',16)+'How it works';
el('theme',()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';setTheme(t);localStorage.setItem('appearance',t)});
el('activity',activity);el('settings',settings);el('demo',help);el('help',help);
el('pay',()=>{if(working)return;if(finished){reset();return}step=1;render()});
setTheme(localStorage.getItem('appearance')==='light'?'light':'dark');
try{
  config=await api('config');
  render();setInterval(tick,500);
}catch{card.textContent='Start the local preview server and reload this page.'}
