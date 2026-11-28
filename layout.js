/* layout.js: edit mode for the widget grid.
   Press and hold any widget (or use Settings > Widgets > Edit layout) to enter it.
   In edit mode you can drag widgets by their handle to rearrange them, remove them with the cross,
   add widgets that are switched off, and pick a size for each one.
   Load it LAST in index.html:  <script src="layout.js?v=1"></script>
   Everything is saved in the same settings as the rest of the app (S.order, S.on and the new S.sz). */
(function(){
const box=document.getElementById('widgets'),ws=document.getElementById('wscroll')||box.parentNode;
let editing=false,drag=null,lp=null;
if(!S.sz||typeof S.sz!=='object'||Array.isArray(S.sz))S.sz={};

/* ---------- sizes ---------- */
/* S normal (one column), W wide (two columns), T tall, L large (wide and tall), F full width */
const CODES=['S','W','T','L','F'];
const LABEL={S:'Normal',W:'Wide',T:'Tall',L:'Large',F:'Full width'};
const SHAPE={S:[10,10],W:[18,10],T:[10,18],L:[18,18],F:[26,10]};
const DEFSZ={search:'F',bookmarks:'F'};
const TILE=/^wx(uv|sun|wind|feels|hum|pres)$/;
const ALLOW=id=>id==='search'?['S','W','F']:TILE.test(id)?['S','W','T']:CODES;
const sizeOf=id=>{const s=S.sz[id]||DEFSZ[id]||'S';return ALLOW(id).includes(s)?s:(DEFSZ[id]||'S')};
const shape=c=>{const w=SHAPE[c][0],h=SHAPE[c][1];return '<svg viewBox="0 0 28 20" width="22" height="16" aria-hidden="true"><rect x="'+(28-w)/2+'" y="'+(20-h)/2+'" width="'+w+'" height="'+h+'" rx="2.5" fill="currentColor"/></svg>'};

/* number of columns the grid is using right now */
function cols(){
  const cs=getComputedStyle(box);
  let n=cs.gridTemplateColumns.split(/\s+/).filter(t=>/^[\d.]+px$/.test(t)).length;
  if(n<1){const g=parseFloat(cs.columnGap)||0,cw=box.clientWidth-(parseFloat(cs.paddingLeft)||0)-(parseFloat(cs.paddingRight)||0);n=Math.max(1,Math.floor((cw+g)/(320+g)))}
  return n;
}
function applySizes(){
  const n=cols();
  [].slice.call(box.children).forEach(el=>{
    const id=el.dataset&&el.dataset.wid;if(!id)return;
    const s=sizeOf(id);
    const col=s==='F'?'1 / -1':'span '+(s==='W'||s==='L'?Math.min(2,n):1);
    if(el.style.gridColumn!==col)el.style.gridColumn=col;
    if(el.dataset.sz!==s)el.dataset.sz=s;
    const th=(s==='T'||s==='L')?'1':'';
    if((el.dataset.th||'')!==th){if(th)el.dataset.th=th;else delete el.dataset.th}
  });
}

/* ---------- styles ---------- */
const css=document.createElement('style');
css.textContent=`
#widgets{--u:clamp(150px,25vmin,280px)}
#widgets>.card[data-th="1"]{--mh:calc(2*var(--u));min-height:var(--mh)}
#widgets>.card[data-th="1"]:not(.list):not(.srch){display:flex;flex-direction:column;justify-content:center}
#widgets>.card[data-th="1"].bm{justify-content:flex-start}
#widgets>.card[data-th="1"].list .lists{max-height:none}

body.editing #gear{display:none}
body.editing #wscroll{padding-top:58px}
body.dragging #wscroll{overflow-y:hidden}
body.dragging{cursor:grabbing}
/* in edit mode every widget is its own tile; scroll effects are switched off and the glass blur is dropped to keep it smooth */
body.editing #widgets>*{transform:none!important;clip-path:none!important;pointer-events:auto!important;position:relative}
body.editing #widgets>.card{min-height:max(130px,var(--mh,0px));overflow:hidden!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;background:linear-gradient(180deg,rgba(78,80,90,.94),rgba(54,56,64,.94))!important}
body.editing #widgets>.card>*:not(.edc){pointer-events:none}
#widgets>.card.edrag{z-index:20;opacity:.97;box-shadow:0 26px 60px rgba(0,0,0,.55)!important;will-change:transform}
.edc{position:absolute;inset:0;z-index:5;border-radius:inherit;background:rgba(8,10,18,.5);box-shadow:inset 0 0 0 2px rgba(255,255,255,.35);display:flex;align-items:center;justify-content:center;touch-action:pan-y;pointer-events:auto!important}
.edn{position:absolute;top:14px;left:50%;transform:translateX(-50%);max-width:calc(100% - 130px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;color:#fff;background:rgba(0,0,0,.5);padding:5px 12px;border-radius:999px;pointer-events:none;line-height:1.2}
.edc .edbtn{padding:0;display:grid;place-items:center;color:#fff;font-size:20px;line-height:1;border-radius:50%}
.edc .edx{position:absolute;left:10px;top:10px;width:34px;height:34px;background:rgba(255,69,58,.95)}
.edc .edh{position:absolute;right:10px;top:10px;width:46px;height:46px;background:rgba(255,255,255,.26);cursor:grab;touch-action:none}
.edc .edh svg{width:24px;height:24px}
.edsz{position:absolute;left:8px;right:8px;bottom:9px;display:flex;justify-content:center;gap:5px;flex-wrap:wrap}
.edc .edsz .edbtn{width:36px;height:30px;border-radius:10px;background:rgba(255,255,255,.2);color:#fff}
.edc .edsz .edbtn.on{background:#f5f5f7;color:#111}
.edflash{animation:edf .9s}
@keyframes edf{30%{box-shadow:0 0 0 4px var(--blue)}}

#edbar{position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);z-index:40;display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:999px;background:rgba(40,42,50,.97);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14),0 10px 30px rgba(0,0,0,.45);max-width:calc(100vw - 16px)}
#edbar[hidden]{display:none}
#edbar .edt{font-size:14px;font-weight:600;color:var(--mute);padding:0 6px;white-space:nowrap}
#edbar button{font-size:15px;padding:8px 14px;white-space:nowrap}
@media (max-width:520px){#edbar .edt{display:none}}
#edAdd{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6)}
#edAdd[hidden]{display:none}
#edAdd .edp{width:min(480px,92vw);max-height:80vh;overflow:auto;border-radius:26px;padding:20px;background:rgba(28,28,30,.96);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1),0 30px 80px rgba(0,0,0,.6)}
#edAdd h3{margin:0 0 10px;font-size:13px;font-weight:600;color:var(--mute);text-transform:uppercase;letter-spacing:.04em}
#edAdd .edl button{display:block;width:100%;text-align:left;border-radius:14px;padding:14px 16px;margin-bottom:8px;font-size:16px}
#edAdd .row{justify-content:flex-end}
#edAdd .row button{font-size:15px;padding:8px 16px}
`;
document.head.appendChild(css);

/* ---------- build the grid ---------- */
layout=function(){
  const keep=ws.scrollTop;
  box.innerHTML='';
  const vis=S.order.filter(id=>S.on[id]&&MAKE[id]);
  vis.forEach(id=>{W[id]=W[id]||MAKE[id]();W[id].dataset.wid=id});
  /* clock and weather share the compact stack while they sit next to each other at normal size */
  const a=vis.indexOf('clock'),b=vis.indexOf('weather');
  const stack=!editing&&a>=0&&b>=0&&Math.abs(a-b)===1&&sizeOf('clock')==='S'&&sizeOf('weather')==='S';
  let st=null;
  vis.forEach(id=>{
    if(stack&&(id==='clock'||id==='weather')){
      if(!st){st=document.createElement('div');st.className='stack';box.appendChild(st)}
      st.appendChild(W[id]);
    }else box.appendChild(W[id]);
  });
  applySizes();
  if(editing)[].slice.call(box.children).forEach(el=>{if(el.dataset.wid)addOv(el,el.dataset.wid)});
  ws.scrollTop=keep;
};

function addOv(el,id){
  const old=el.querySelector(':scope>.edc');if(old)old.remove();
  const o=document.createElement('div');o.className='edc';
  const x=document.createElement('button');x.className='edbtn edx';x.textContent='×';x.setAttribute('aria-label','Remove '+(NAMES[id]||id));x.title='Remove';
  const h=document.createElement('button');h.className='edbtn edh';h.setAttribute('aria-label','Move '+(NAMES[id]||id));h.title='Drag to move';
  h.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>';
  const n=document.createElement('div');n.className='edn';n.textContent=NAMES[id]||id;
  const z=document.createElement('div');z.className='edsz';
  const cur=sizeOf(id);
  ALLOW(id).forEach(c=>{
    const k=document.createElement('button');k.className='edbtn'+(c===cur?' on':'');k.dataset.s=c;k.title=LABEL[c];k.setAttribute('aria-label',LABEL[c]);k.innerHTML=shape(c);z.appendChild(k);
  });
  o.append(x,h,n,z);el.appendChild(o);
}

/* remove and resize buttons */
box.addEventListener('click',e=>{
  if(!editing)return;
  const bt=e.target.closest('.edbtn');if(!bt)return;
  const card=bt.closest('#widgets>.card'),id=card&&card.dataset.wid;if(!id)return;
  if(bt.classList.contains('edx')){S.on[id]=0;save();layout();return}
  if(bt.dataset.s){S.sz[id]=bt.dataset.s;save();applySizes();addOv(card,id)}
});

/* ---------- dragging ---------- */
box.addEventListener('pointerdown',e=>{
  if(!editing||(e.pointerType==='mouse'&&e.button!==0))return;
  const h=e.target.closest('.edh');if(!h)return;
  const card=h.closest('#widgets>.card');if(!card)return;
  e.preventDefault();
  drag={card:card,id:card.dataset.wid,pid:e.pointerId,x0:e.clientX,y0:e.clientY,px:e.clientX,py:e.clientY,on:false,cx:0,cy:0,s0:ws.scrollTop,swap:0,k:1,arr:[],raf:0};
});
addEventListener('pointermove',e=>{
  const d=drag;if(!d||e.pointerId!==d.pid)return;
  d.px=e.clientX;d.py=e.clientY;
  if(!d.on){if(Math.hypot(d.px-d.x0,d.py-d.y0)<6)return;startDrag()}
  place();
});
addEventListener('pointerup',endDrag);
addEventListener('pointercancel',endDrag);

function startDrag(){
  const d=drag,c=d.card;d.on=true;
  /* measure how far a 100px shift moves the card on screen, so the Widget size zoom is handled */
  c.style.transition='none';
  c.style.setProperty('transform','translate(0,0)','important');
  const l0=c.getBoundingClientRect().left;
  c.style.setProperty('transform','translate(100px,0)','important');
  d.k=(c.getBoundingClientRect().left-l0)/100||1;if(d.k<.2)d.k=1;
  const kids=[].slice.call(box.children);
  d.arr=kids.map(x=>x.dataset.wid);
  kids.forEach((x,i)=>{x.style.order=i});
  c.classList.add('edrag');document.body.classList.add('dragging');
  d.raf=requestAnimationFrame(edge);
}
function shift(){
  const d=drag,ds=ws.scrollTop-d.s0;
  d.card.style.setProperty('transform','translate('+((d.px-d.x0)/d.k+d.cx)+'px,'+((d.py-d.y0+ds)/d.k+d.cy)+'px) scale(1.03)','important');
}
function place(){
  const d=drag,c=d.card;shift();
  const now=performance.now();if(now-d.swap<220)return;
  const kids=[].slice.call(box.children);
  let hit=null;
  kids.forEach(x=>{if(x===c||hit)return;const r=x.getBoundingClientRect();if(d.px>=r.left&&d.px<=r.right&&d.py>=r.top&&d.py<=r.bottom)hit=x});
  if(!hit)return;
  const from=d.arr.indexOf(d.id),to=d.arr.indexOf(hit.dataset.wid);
  if(from<0||to<0||from===to)return;
  const before=kids.map(x=>x.getBoundingClientRect());
  d.arr.splice(from,1);d.arr.splice(to,0,d.id);
  kids.forEach(x=>{x.style.order=d.arr.indexOf(x.dataset.wid)});
  const after=kids.map(x=>x.getBoundingClientRect());
  const moved=[];
  kids.forEach((x,i)=>{
    const dx=before[i].left-after[i].left,dy=before[i].top-after[i].top;
    if(x===c){d.cx+=dx/d.k;d.cy+=dy/d.k;return}
    if(Math.abs(dx)<1&&Math.abs(dy)<1)return;
    x.style.transition='none';
    x.style.setProperty('transform','translate('+dx/d.k+'px,'+dy/d.k+'px)','important');
    moved.push(x);
  });
  /* the dragged card's layout slot moved by (after - before); cx/cy above cancel that so it stays under the finger */
  shift();
  void box.offsetHeight;
  moved.forEach(x=>{x.style.transition='transform .16s ease';x.style.setProperty('transform','translate(0,0)','important')});
  setTimeout(()=>moved.forEach(x=>{if(x!==(drag&&drag.card)){x.style.removeProperty('transition');x.style.removeProperty('transform')}}),210);
  d.swap=now;
}
/* scroll while dragging near the top or bottom of the widget area */
function edge(){
  const d=drag;if(!d||!d.on)return;
  const r=ws.getBoundingClientRect(),zone=70;let v=0;
  if(d.py<r.top+zone)v=-Math.ceil((r.top+zone-d.py)/zone*14);
  else if(d.py>r.bottom-zone)v=Math.ceil((d.py-(r.bottom-zone))/zone*14);
  if(v){const b=ws.scrollTop;ws.scrollTop=b+v;if(ws.scrollTop!==b)place()}
  d.raf=requestAnimationFrame(edge);
}
function endDrag(e){
  const d=drag;if(!d||(e&&e.pointerId!==d.pid))return;
  drag=null;cancelAnimationFrame(d.raf);
  if(!d.on)return;
  document.body.classList.remove('dragging');d.card.classList.remove('edrag');
  [].slice.call(box.children).forEach(x=>{x.style.removeProperty('transform');x.style.removeProperty('transition');x.style.removeProperty('order')});
  /* write the new order back: the shown widgets take over the slots they already had, hidden ones stay put */
  const shown={};d.arr.forEach(id=>{shown[id]=1});
  const slots=[];S.order.forEach((id,i)=>{if(shown[id])slots.push(i)});
  slots.forEach((pos,k)=>{S.order[pos]=d.arr[k]});
  save();layout();
}

/* ---------- toolbar and the add sheet ---------- */
const bar=document.createElement('div');bar.id='edbar';bar.hidden=true;
bar.innerHTML='<span class="edt">Edit layout</span><button class="edbtn" id="edAddB">+ Add widget</button><button class="edbtn" id="edReset">Reset</button><button class="edbtn on" id="edDone">Done</button>';
document.body.appendChild(bar);
const sheet=document.createElement('div');sheet.id='edAdd';sheet.hidden=true;
sheet.innerHTML='<div class="edp"><h3>Add a widget</h3><div class="edl"></div><div class="row"><button class="edbtn" id="edAddX">Close</button></div></div>';
document.body.appendChild(sheet);

function openAdd(){
  const l=sheet.querySelector('.edl');l.innerHTML='';
  const off=S.order.filter(id=>MAKE[id]&&!S.on[id]);
  if(!off.length)l.innerHTML='<div class="sub">Every widget is already on screen.</div>';
  off.forEach(id=>{const b=document.createElement('button');b.className='edbtn';b.textContent=NAMES[id]||id;b.onclick=()=>addW(id);l.appendChild(b)});
  sheet.hidden=false;
}
function addW(id){
  S.on[id]=1;S.order=S.order.filter(x=>x!==id);S.order.push(id);save();sheet.hidden=true;layout();
  const el=W[id];
  if(el)requestAnimationFrame(()=>{el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.add('edflash');setTimeout(()=>el.classList.remove('edflash'),900)});
}
$('#edAddB').onclick=openAdd;
$('#edAddX').onclick=()=>{sheet.hidden=true};
sheet.addEventListener('click',e=>{if(e.target===sheet)sheet.hidden=true});

/* reset needs a second tap, so it can't happen by accident */
const DEF_ORDER=['search','bookmarks','clock','weather','wxuv','wxsun','wxwind','wxfeels','wxhum','wxpres','timer','spotify','tasks','homework'];
const DEF_ON={search:1,bookmarks:1,clock:1,weather:1,timer:1,spotify:1,tasks:1,homework:1};
let rt=0;const rs=$('#edReset');
rs.onclick=()=>{
  if(!rt){rs.textContent='Tap again to reset';rt=setTimeout(()=>{rt=0;rs.textContent='Reset'},3000);return}
  clearTimeout(rt);rt=0;rs.textContent='Reset';
  const first=DEF_ORDER.filter(id=>MAKE[id]);
  S.order=first.concat(S.order.filter(id=>first.indexOf(id)<0));
  S.order.forEach(id=>{if(first.indexOf(id)>=0||S.on[id]===undefined)S.on[id]=DEF_ON[id]?1:0});
  S.sz={};save();layout();
};

/* ---------- enter and leave ---------- */
function enterEdit(){
  if(editing)return;
  editing=true;cancelLp();
  document.body.classList.add('editing');bar.hidden=false;
  wake();layout();
}
function exitEdit(){
  if(!editing)return;
  if(drag)endDrag();
  editing=false;
  document.body.classList.remove('editing','dragging');bar.hidden=true;sheet.hidden=true;
  Object.keys(W).forEach(id=>{const o=W[id]&&W[id].querySelector&&W[id].querySelector(':scope>.edc');if(o)o.remove()});
  save();layout();wake();
}
$('#edDone').onclick=exitEdit;
addEventListener('keydown',e=>{if(e.key==='Escape'&&editing){if(!sheet.hidden)sheet.hidden=true;else exitEdit()}});

/* while editing, taps on widgets must not open the weather page or press buttons, and the display must not fall back to the clock */
addEventListener('click',e=>{
  if(!editing)return;
  const t=e.target;if(!t||!t.closest)return;
  if(t.closest('.edbtn,#edbar,#edAdd'))return;
  if(t.closest('#widgets')){e.stopPropagation();e.preventDefault()}
},true);
const _set=setActive;
setActive=function(a){if(!a&&editing)return;_set(a)};

/* press and hold a widget to start editing */
function cancelLp(){if(lp){clearTimeout(lp.t);lp=null}}
document.addEventListener('pointerdown',e=>{
  if(editing||(e.pointerType==='mouse'&&e.button!==0))return;
  const t=e.target;if(!t||!t.closest||!t.closest('#widgets .card'))return;
  if(t.closest('input,textarea,select,button,a,.ringwrap'))return;
  cancelLp();
  lp={x:e.clientX,y:e.clientY,t:setTimeout(()=>{lp=null;enterEdit()},650)};
});
document.addEventListener('pointermove',e=>{if(lp&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>10)cancelLp()});
document.addEventListener('pointerup',cancelLp);
document.addEventListener('pointercancel',cancelLp);

/* button in Settings */
const ord=document.getElementById('order');
if(ord){
  ord.insertAdjacentHTML('afterend','<div class="row"><button id="edEnter">Edit layout…</button></div><small>Drag widgets to rearrange them, resize them, and add or remove them right on the display. You can also press and hold any widget.</small>');
  document.getElementById('edEnter').onclick=()=>{document.getElementById('close').click();setTimeout(enterEdit,50)};
}

/* keep sizes right when the window or the Widget size zoom changes */
let ra=0;const req=()=>{if(!ra)ra=requestAnimationFrame(()=>{ra=0;applySizes()})};
addEventListener('resize',req);
if(window.ResizeObserver)new ResizeObserver(req).observe(box);

layout();
})();
