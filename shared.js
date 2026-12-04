const $=id=>document.getElementById(id);
const Z={vvip:['VVIP','#d4a843'],vip:['VIP','#d6404e'],nf:['Normal (ด้านหน้า)','#3b82d6'],rear:['Rear (ด้านหลัง)','#3fa55b']};
const ROWS=[['A','vip'],['B','vip'],['C','nf'],['D','nf'],['E','nf'],...'FGHIJKLMNOPQR'.split('').map(r=>[r,'rear'])];
const seatInfo={};['1','2'].forEach(n=>seatInfo['V'+n]={z:'vvip',l:'VVIP '+n});
ROWS.forEach(([r,z])=>['L','R'].forEach(s=>{for(let n=1;n<=10;n++)seatInfo[`${r}-${s}${n}`]={z,l:`${r}${s=='L'?' ซ้าย ':' ขวา '}${n}`}}));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(path,body,pin){
 const h={'content-type':'application/json'};if(pin)h['x-admin']=pin;
 const r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined});
 const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(d.error||'error'),{status:r.status,data:d});return d}
function mapHtml(booked,sel,fn,lock){
 const b=id=>{const t=booked[id];return `<button class="s ${t?'x':''} ${sel.has(id)?'on':''}" style="background:${Z[seatInfo[id].z][1]}" ${t&&lock?'disabled':''} title="${seatInfo[id].l}" onclick="${fn}('${id}')"></button>`};
 let h=`<div class="r"><span class="rl"></span>${b('V1')}${b('V2')}</div>`;
 ROWS.forEach(([r])=>{let l='',x='';for(let n=1;n<=10;n++){l+=b(`${r}-L${n}`);x+=b(`${r}-R${n}`)}h+=`<div class="r"><span class="rl">${r}</span>${l}<span class="aisle"></span>${x}<span class="rl">${r}</span></div>`});return h}
const priceOf=(cfg,id)=>+cfg.prices[seatInfo[id].z]||0;
function posterEl(cfg){const p=$('pz');if(p&&cfg.poster&&cfg.poster.startsWith('data:image/')){p.outerHTML='<img id="pz" alt="" src="'+cfg.poster+'">'}}

function shrink(file,maxW,q){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>{const w=Math.min(maxW,im.width),c=document.createElement('canvas');c.width=w;c.height=im.height*w/im.width;c.getContext('2d').drawImage(im,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',q))};im.onerror=no;im.src=URL.createObjectURL(file)})}
