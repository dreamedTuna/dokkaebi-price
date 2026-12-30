/* ===================== 📊 깨비 사냥 기록 =====================
   사냥 측정 화면 캡처 → 마릿수·정기단·측정 시간을 읽어 분당/시간당으로 계산하고, 이름을 붙여 저장해요.
   큰 화면(📊 사냥 탭)과 깨비 미니(📊 사냥)에서 모두 캡처를 넣을 수 있어요. */
(function(){
"use strict";
const HK="dk-hunt-v1";
let H={recs:[], sort:"new"};
try{ const r=JSON.parse(localStorage.getItem(HK)||"null"); if(r&&typeof r==="object") H={...H,...r, recs:Array.isArray(r.recs)?r.recs.slice(-300):[]}; }catch(e){}
// 4.4.0까지는 동전(엽전) 숫자를 정기단으로 저장했어서, 옛 기록은 엽전 칸으로 옮김
H.recs.forEach(r=>{ if(r && !r.v){ r.yj=r.jg??null; r.jg=null; r.v=2; } });
const save=()=>{ try{ localStorage.setItem(HK,JSON.stringify(H)); }catch(e){} };
// 미니 창이 따로 떠 있으면(PC) 미니 칸은 그 창 안에 있어서 거기서도 찾음
const $$=id=>document.getElementById(id) || (typeof pipWin!=="undefined" && pipWin && !pipWin.closed ? pipWin.document.getElementById(id) : null);
const e_=t=>(typeof esc==="function"?esc(t):String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])));
const fmtN=n=>n==null||!isFinite(n)?"–":Math.round(n).toLocaleString();
const fmt1=n=>n==null||!isFinite(n)?"–":(Math.round(n*10)/10).toLocaleString();
const fmtT=s=>{ s=Math.max(0,Math.round(s||0)); const h=Math.floor(s/3600), m=Math.floor(s%3600/60), x=s%60; return h?`${h}:${String(m).padStart(2,"0")}:${String(x).padStart(2,"0")}`:`${m}:${String(x).padStart(2,"0")}`; };
const parseT=t=>{ t=String(t||"").trim().replace(/[^\d:]/g,""); if(!t) return null; const p=t.split(":").map(Number); if(p.some(isNaN)) return null; if(p.length===3) return p[0]*3600+p[1]*60+p[2]; if(p.length===2) return p[0]*60+p[1]; if(p.length===1) return p[0]*60; return null; };
const rate=(v,sec)=>({min: sec>0&&v!=null? v/(sec/60):null, hour: sec>0&&v!=null? v/(sec/3600):null});
const kk=(m)=>typeof kkSVG==="function"?kkSVG(m):"";
let cur=null;      // 지금 읽은(또는 입력 중인) 값 {kills,jg,sec,bag,items}
let busy=false;

/* ---------- 캡처 읽기 ---------- */
async function prep(file){
  const bmp=await createImageBitmap(file);
  const k=Math.max(1,Math.min(3.2, 1500/Math.max(bmp.width,bmp.height)));
  const W=Math.round(bmp.width*k), Hh=Math.round(bmp.height*k);
  const c=document.createElement("canvas"); c.width=W; c.height=Hh; const g=c.getContext("2d"); g.imageSmoothingQuality="high"; g.drawImage(bmp,0,0,W,Hh);
  const im=g.getImageData(0,0,W,Hh), d=im.data;
  // 어둡게 찍힌 캡처는 가장 밝은 글자가 흰색이 되도록
  { const hist=new Uint32Array(256); for(let i=0;i<d.length;i+=16) hist[Math.max(d[i],d[i+1],d[i+2])]++; let tot=0; for(const v of hist) tot+=v; let acc=0,p=255; for(let v=255;v>=0;v--){ acc+=hist[v]; if(acc>=tot*0.004){p=v;break;} }
    if(p<232&&p>90){ const kk2=250/p; for(let i=0;i<d.length;i+=4){ d[i]=Math.min(255,d[i]*kk2); d[i+1]=Math.min(255,d[i+1]*kk2); d[i+2]=Math.min(255,d[i+2]*kk2); } } }
  g.putImageData(im,0,0);
  return {W,H:Hh,orig:new Uint8ClampedArray(d),canvas:c};
}
// 측정 창 부분만 잘라 크게 (풀 화면 캡처용)
function cropP(P,b){
  const x0=Math.max(0,Math.round(b.x0)), y0=Math.max(0,Math.round(b.y0)), x1=Math.min(P.W,Math.round(b.x1)), y1=Math.min(P.H,Math.round(b.y1));
  const cw=x1-x0, ch=y1-y0, k=Math.max(1,Math.min(3.2,1300/Math.max(cw,1)));
  const c=document.createElement("canvas"); c.width=Math.round(cw*k); c.height=Math.round(ch*k); const g=c.getContext("2d"); g.imageSmoothingQuality="high"; g.drawImage(P.canvas,x0,y0,cw,ch,0,0,c.width,c.height);
  const map=t=>t&&{...t, x0:(t.x0-x0)*k, x1:(t.x1-x0)*k, y0:(t.y0-y0)*k, y1:(t.y1-y0)*k, cy:(t.cy-y0)*k, h:t.h*k};
  return {W:c.width,H:c.height,orig:new Uint8ClampedArray(g.getImageData(0,0,c.width,c.height).data),canvas:c,cropped:true, hint:b.hint?{bagTok:map(b.hint.bagTok), h:b.hint.h*k, bag:b.hint.bag, B:b.hint.B!=null?(b.hint.B-x0)*k:null}:null};
}
// 흰 글씨만 남겨 흰 바탕 검은 글씨로 (영역·배율·밝기 기준을 바꿔 여러 번 읽기용)
// 흑백(회색조) 읽기용: 흰 글자를 검게 바꾸고 색 있는 부분은 지움 — 잘라낸 큰 화면에서 5·9·0 구분이 더 잘 됨
function grayC(P,b,sc){ const x0=Math.max(0,Math.round(b.x0)), x1=Math.min(P.W,Math.round(b.x1)), y0=Math.max(0,Math.round(b.y0)), y1=Math.min(P.H,Math.round(b.y1)), cw=x1-x0, ch=y1-y0;
  const s2=document.createElement('canvas'); s2.width=cw; s2.height=ch; const g2=s2.getContext('2d'), id=g2.createImageData(cw,ch);
  for(let y=0;y<ch;y++) for(let x=0;x<cw;x++){ const i=((y0+y)*P.W+(x0+x))*4, j=(y*cw+x)*4; const r=P.orig[i],gg=P.orig[i+1],bb=P.orig[i+2], mx=Math.max(r,gg,bb), mn=Math.min(r,gg,bb); let v= mx-mn>70? 255 : 255-mn; v=Math.max(0,Math.min(255,(v-40)*1.6)); id.data[j]=id.data[j+1]=id.data[j+2]=v; id.data[j+3]=255; }
  g2.putImageData(id,0,0); const c=document.createElement('canvas'); c.width=Math.round(cw*sc)+40; c.height=Math.round(ch*sc)+40; const g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(s2,20,20,cw*sc,ch*sc); return c; }
// 아이템 칸 가운데를 보고 무슨 아이템인지 점수(0~1)
//  orb(정기단, 까만 공): 채도 낮은 회색이 대부분이고 밝기가 고름 — 상자처럼 회색 섞인 아이템은 밝기 차가 커서 빠짐
//  yohon(요혼석, 청록 보석): 청록색이 대부분 — 파란 구슬은 파란색이 강해서, 반짝이 주머니는 청록 비율이 낮아서 빠짐
function itemScore(P,x0,y0,S,kind){
  const a=Math.round(x0+S*0.2), b=Math.round(x0+S*0.65), c=Math.round(y0+S*0.2), d=Math.round(y0+S*0.65);
  if(a<0||c<0||b>P.W||d>P.H||b-a<4||d-c<4) return 0;
  let n=0, low=0, blue=0, cyan=0, lum=0, lum2=0; const st=Math.max(1,Math.floor((b-a)/24));
  for(let y=c;y<d;y+=st) for(let x=a;x<b;x+=st){ const i=(y*P.W+x)*4, r=P.orig[i],g=P.orig[i+1],bb=P.orig[i+2], mx=Math.max(r,g,bb), mn=Math.min(r,g,bb), l=(r+g+bb)/3;
    n++; lum+=l; lum2+=l*l; if(mx-mn<24) low++; if(bb-r>40 && bb>=g) blue++; if(g-r>45 && bb-r>30 && Math.abs(g-bb)<45 && g>90) cyan++; }
  lum/=n; const sd=Math.sqrt(Math.max(0,lum2/n-lum*lum));
  if(kind==="yohon") return (lum>25 && lum<200)? (cyan/n)*(1-blue/n) : 0;
  return (lum>28 && lum<135 && sd/lum<0.5 && sd/lum>0.14)? low/n : 0;   // 너무 고른 건 빈 칸·배경
}
function mask(P,b,scale,thr){
  b=b||{x0:0,y0:0,x1:P.W,y1:P.H}; scale=scale||1;
  const x0=Math.max(0,Math.round(b.x0)), x1=Math.min(P.W,Math.round(b.x1)), y0=Math.max(0,Math.round(b.y0)), y1=Math.min(P.H,Math.round(b.y1));
  const cw=Math.max(1,x1-x0), ch=Math.max(1,y1-y0);
  const s=document.createElement("canvas"); s.width=cw; s.height=ch; const sg=s.getContext("2d"), id=sg.createImageData(cw,ch);
  for(let y=0;y<ch;y++) for(let x=0;x<cw;x++){ const i=((y0+y)*P.W+(x0+x))*4, j=(y*cw+x)*4; const r=P.orig[i],gg=P.orig[i+1],bb=P.orig[i+2], mx=Math.max(r,gg,bb), mn=Math.min(r,gg,bb);
    const v=(mn>thr && mx-mn<60)?0:255; id.data[j]=id.data[j+1]=id.data[j+2]=v; id.data[j+3]=255; }
  sg.putImageData(id,0,0);
  if(scale===1 && !arguments[1]) return s;
  const pad=24, c=document.createElement("canvas"); c.width=Math.round(cw*scale)+pad*2; c.height=Math.round(ch*scale)+pad*2;
  const g=c.getContext("2d"); g.fillStyle="#fff"; g.fillRect(0,0,c.width,c.height); g.imageSmoothingEnabled=true; g.drawImage(s,pad,pad,cw*scale,ch*scale); return c;
}
const digits=t=>String(t||"").replace(/[oO]/g,"0").replace(/[lI|]/g,"1").replace(/[^\d]/g,"");
const TIME_RE=/(\d{1,2})\s*[:;.]\s*(\d{2})\s*[:;.]\s*(\d{2})/;
// '06:02:08' · '806:02:08'(시계 아이콘) · '0602:08'(콜론 하나 빠짐) → 초. 분·초가 60 이상이면 시간이 아님
function timeOf(t){ t=String(t||"").replace(/\s/g,"").replace(/[oO]/g,"0").replace(/[lI|]/g,"1");
  const ok=(h,m,x)=> m<60 && x<60 && h<100 ? h*3600+m*60+x : null;
  let m=t.match(/(\d{1,2})[:;.](\d{2})[:;.](\d{2})(?!\d)/); if(m){ const v=ok(+m[1],+m[2],+m[3]); if(v!=null) return v; }
  m=t.match(/(?:^|\D|^\d)(\d{2})(\d{2})[:;](\d{2})(?!\d)/); if(m){ const v=ok(+m[1],+m[2],+m[3]); if(v!=null) return v; }
  m=t.match(/(\d{2})[:;](\d{2})(\d{2})(?!\d)/); if(m){ const v=ok(+m[1],+m[2],+m[3]); if(v!=null) return v; }
  return null; }
async function readImage(file,onStep){
  const w=await getWorker(); return await readP(w, await prep(file), onStep);
}
async function readP(w,P,onStep){
  const say=t=>{ if(onStep) onStep(t); };
  say("숫자를 찾는 중…");
  const words=[];
  for(const thr of [150,120]){
    await w.setParameters({tessedit_pageseg_mode:"11", tessedit_char_whitelist:"0123456789:/,."});
    const r=await w.recognize(mask(P,null,1,thr));
    (r.data.words||[]).forEach(x=>{ const t=x.text.trim(); if(!t) return; words.push({t, x0:x.bbox.x0, x1:x.bbox.x1, y0:x.bbox.y0, y1:x.bbox.y1, cy:(x.bbox.y0+x.bbox.y1)/2, h:x.bbox.y1-x.bbox.y0, conf:x.confidence}); });
    const bagW=words.find(x=>/\d\s*\/\s*\d/.test(x.t));
    const hasJg=bagW && words.some(x=>x!==bagW && Math.abs(x.cy-bagW.cy)<bagW.h*0.6 && x.x0>bagW.x1 && digits(x.t).length>=2);
    if(words.some(x=>TIME_RE.test(x.t)) && bagW && hasJg) break;
  }
  // 같은 자리의 중복 단어 합치기
  const ws=[]; words.forEach(x=>{ const o=ws.find(y=>Math.abs(y.cy-x.cy)<x.h*0.5 && Math.abs(y.x0-x.x0)<x.h*0.8); if(!o) ws.push(x); else if((x.conf||0)>(o.conf||0)) Object.assign(o,x); });
  // 줄 단위로 묶기
  const rows=[]; ws.slice().sort((a,b)=>a.cy-b.cy).forEach(x=>{ const r=rows.find(r=>Math.abs(r.cy-x.cy)<Math.max(r.h,x.h)*0.55); if(r){ r.ws.push(x); r.h=Math.max(r.h,x.h); } else rows.push({cy:x.cy,h:x.h,ws:[x]}); });
  rows.forEach(r=>r.ws.sort((a,b)=>a.x0-b.x0));
  const bagTokPre=ws.filter(x=>/^(\d{1,4})\s*\/\s*(\d{2,4})$/.test(x.t)).sort((a,b)=>a.cy-b.cy)[0]||null;
  // ① 측정 시간 (00:02:12)
  let sec=null, timeBox=null;
  for(const r of rows){ if(bagTokPre && r.cy<bagTokPre.cy) continue;
    for(let i=0;i<r.ws.length && sec==null;i++){ const a=r.ws[i], b=r.ws[i+1];
      const pair = b && b.x0-a.x1 < a.h*0.6 ? [a,b] : [a];
      for(const grp of (pair.length>1?[[a],pair]:[pair])){ const v=timeOf(grp.map(x=>x.t).join("")); if(v!=null && /[:;]/.test(grp.map(x=>x.t).join(""))){ sec=v; timeBox={x0:Math.min(...grp.map(x=>x.x0)), x1:Math.max(...grp.map(x=>x.x1)), y0:Math.min(...grp.map(x=>x.y0)), y1:Math.max(...grp.map(x=>x.y1)), h:Math.max(...grp.map(x=>x.h))}; break; } } }
    if(sec!=null) break; }
  // ② 가방 (135/450) — 이 줄 오른쪽이 정기단
  let bag=null, bagRow=null, bagTok=null;
  // 가방 'a/b' 후보 중: 쉼표 없는 짧은 숫자이고, 같은 줄 오른쪽에 큰 숫자(정기단)가 있는 것을 먼저 (체력 177,983/214,814 같은 건 뒤로)
  { const cands=[]; rows.forEach(r=>r.ws.forEach(x=>{ const m=x.t.match(/^(\d{1,4})\s*\/\s*(\d{2,4})$/); if(m){ const right=r.ws.some(y=>y.x0>x.x1 && digits(y.t).length>=2 && !/\//.test(y.t)); cands.push({r,x,m,score:(right?2:0)+(+m[2]>=50?1:0)}); } }));
    const c=cands.sort((a,b)=>b.score-a.score||a.r.cy-b.r.cy)[0]; if(c){ bag=[+c.m[1],+c.m[2]]; bagRow=c.r; bagTok=c.x; } }
  const medH=r=>{ const hs=r.ws.map(x=>x.h).sort((a,b)=>a-b); return hs[Math.floor(hs.length/2)]||r.h; };
  if(bagTok && !P.cropped){
    const h=medH(bagRow), right=bagRow.ws.filter(x=>x.x0>bagTok.x1 && digits(x.t).length>=3).sort((a,b)=>b.x1-a.x1)[0];
    const x1=right? right.x1 : bagTok.x1+h*16;
    const box={x0:bagTok.x0-h*3, x1:x1+h*2.5, y0:bagTok.cy-h*5, y1:bagTok.cy+h*17, hint:{bagTok, h, bag, B:right?right.x1:null}};
    // 측정 창이 캡처의 일부일 때만(풀 화면) 잘라 크게 읽기
    if((box.x1-box.x0)<P.W*0.7 || (box.y1-box.y0)<P.H*0.7){ say("측정 창을 찾았어요 · 크게 읽는 중…"); return await readP(w, cropP(P,box), onStep); }
  }
  const isNum=x=>digits(x.t).length>=1 && !/[:\/]/.test(x.t);
  // ③ 마릿수 = 맨 위 줄(가방 줄보다 위)의 숫자
  let killTok=null;
  if(bagTok){
    const h=medH(bagRow), right=bagRow.ws.filter(x=>x.x0>bagTok.x1 && digits(x.t).length>=2).sort((a,b)=>b.x1-a.x1)[0];
    // 가방 줄 바로 위에서, 오른쪽 끝이 정기단과 맞는(오른쪽 정렬) 숫자 중 가방 줄에 가장 가까운 것
    const near=rows.filter(r=>r.cy<bagTok.cy-h*0.9 && r.cy>bagTok.cy-h*4.2).flatMap(r=>r.ws.filter(isNum)).filter(x=>x.x1>bagTok.x1 && +digits(x.t)>0);
    const aligned=right? near.filter(x=>Math.abs(x.x1-right.x1)<h*2.5) : near;
    killTok = (aligned.length? aligned : near).sort((a,b)=> b.cy-a.cy || digits(b.t).length-digits(a.t).length)[0]||null;
    // 못 찾았으면 가방 줄 위 칸을 직접 잘라 읽기
    if(!killTok){ const xr=right? right.x1+h*0.6 : bagTok.x1+h*16; const y0=bagTok.cy-h*3.8, y1=bagTok.cy-h*1.2; killTok={t:"", x0:bagTok.x1+h, x1:xr, y0, y1, h, cy:(y0+y1)/2, guess:true}; }
  } else {
    const upper=rows.filter(r=>!timeBox || r.cy<timeBox.y0);
    for(const r of upper){ const n=r.ws.filter(isNum).sort((a,b)=>b.x1-a.x1)[0]; if(n){ killTok=n; break; } }
  }
  // ④ 정기단 = 가방 줄의 오른쪽 숫자 (없으면 마릿수 아래 줄에서 가장 큰 숫자)
  let jgTok=null;
  if(bagRow) jgTok=bagRow.ws.filter(x=>isNum(x) && x!==bagTok && x.x0>bagTok.x1).sort((a,b)=>digits(b.t).length-digits(a.t).length)[0]||null;
  if(!jgTok){ const below=rows.filter(r=>killTok? r.cy>killTok.cy+killTok.h : true).flatMap(r=>r.ws.filter(isNum)).filter(x=>x!==killTok && digits(x.t).length>=3); jgTok=below.sort((a,b)=>+digits(b.t)-+digits(a.t))[0]||null; }
  if(bagRow && !jgTok){ const y0=bagTok.y0-bagTok.h*0.3, y1=bagTok.y1+bagTok.h*0.3; jgTok={t:"", x0:bagTok.x1+(P.W-bagTok.x1)*0.35, x1:P.W-2, y0, y1, h:bagTok.h, cy:(y0+y1)/2, guess:true}; }
  // ⑥ 아이템 칸: 정기단(까만 공)·요혼석(청록 보석) — 칸 자리는 줍는 순서마다 달라서 모양·색으로 찾음
  const oBag = bagTok || (P.hint && P.hint.bagTok);   // 잘라낸 화면에서 가방 숫자를 다시 못 읽었으면 처음 화면에서 찾은 자리를 씀
  if(!bag && P.hint) bag=P.hint.bag;
  const used=new Set([jgTok,killTok]);
  // 아이템 칸 자리: 측정 창은 크기만 달라지고 모양은 같아서, 가방 글자 왼쪽(A)과 엽전 숫자 오른쪽(B) 사이 거리로 칸 위치를 계산
  //  (세 캡처에서 잰 값: 첫 칸 왼쪽 = A-0.117D, 칸 간격 0.233D, 칸 크기 0.215D, D=B-A)
  const gridA = oBag? oBag.x0 : null;
  const gridB = (jgTok && !jgTok.guess && oBag && jgTok.x1>oBag.x1) ? jgTok.x1 : (P.hint && P.hint.B) || null;
  const findItem=(kind,thrTok,thrScan)=>{
    if(!oBag || gridA==null || gridB==null) return null; const bagTok=oBag;
    const D=gridB-gridA; if(D<20) return null;
    const left=gridA-D*0.117, pitch=D*0.233, S=D*0.215;
    const ylo=bagTok.y1, yhi=timeBox? timeBox.y0 : bagTok.cy+D*1.2;
    // 칸 숫자 후보: 가방 줄 아래, 글자 높이가 칸 숫자 크기쯤인 것
    const cands=ws.filter(x=>isNum(x) && !used.has(x) && x.cy>ylo && x.cy<yhi && x.h>D*0.022 && x.h<D*0.085);
    // 칸 숫자들의 보통 높이 — 조각 글자(잘린 윗줄 등)는 키가 달라서 뺌
    const mT=D*0.047;   // 칸 숫자 높이는 창 크기에 비례 (세 캡처에서 0.044~0.05)
    let best=null;
    for(const t of cands){ if(t.h<mT*0.7 || t.h>mT*1.4) continue;
      const i=Math.round((t.x1-(left+S))/pitch); if(i<0||i>4) continue;   // 한 줄에 5칸
      const colR=left+i*pitch+S; if(Math.abs(t.x1-colR)>D*0.07) continue;   // 숫자는 칸 오른쪽 끝에 붙어 있음
      for(const dy of [0,0.012,-0.012,0.025]){ const y1=t.y1+D*(0.012+dy); if(y1-S<bagTok.y1-D*0.01) continue;   // 가방 줄에 가려 잘린 칸은 안 셈
        const sc=itemScore(P,colR-S,y1-S,S,kind); if(!best||sc>best.sc) best={sc,t,x0:colR-S,y1}; } }
    if(best && best.sc>=thrTok){
      // '1,817'이 '1,' '817'로 나뉘었으면 같은 칸 안의 왼쪽 조각을 붙임
      let t=best.t; const lf=/^[,.]/.test(t.t)||/^\d{3}$/.test(t.t) ? cands.filter(y=>y!==t && Math.abs(y.cy-t.cy)<t.h*0.6 && y.x1<=t.x0+2 && y.x0>best.x0 && /[,.]$|^\d{1,3}$/.test(y.t) && !/[,.]/.test(t.t.slice(1))) : [];   // 쉼표 앞뒤로 나뉜 경우만 붙임
      used.add(best.t); lf.forEach(x=>used.add(x));
      if(lf.length){ const L=lf.sort((a,b)=>a.x0-b.x0)[0]; t={...t, t:digits(L.t)+digits(t.t), x0:L.x0}; }
      return t; }
    if(!isFinite(thrScan)) return null;
    // 숫자를 못 잡았으면: 다른 칸 숫자가 있는 줄에서, 숫자가 안 잡힌 칸만 확인
    //  (아이템 칸이면 오른쪽 아래에 흰 숫자가 꼭 있음 → 빈 칸·뒤 배경은 여기서 걸러짐)
    const whiteBR=(x0,y0)=>{ let n=0,wt=0; const a=Math.round(x0+S*0.5), b=Math.round(x0+S), c=Math.round(y0+S*0.68), d=Math.round(y0+S); if(a<0||c<0||b>P.W||d>P.H) return 0;
      for(let y=c;y<d;y+=2) for(let x=a;x<b;x+=2){ const i=(y*P.W+x)*4; n++; if(Math.min(P.orig[i],P.orig[i+1],P.orig[i+2])>200) wt++; } return n? wt/n : 0; };
    const okT=cands.filter(t=>t.h>=mT*0.7 && t.h<=mT*1.4), rowsY=[];
    okT.forEach(t=>{ if(!rowsY.some(y=>Math.abs(y-t.y1)<S*0.4)) rowsY.push(t.y1); });
    const taken=(i,y)=>okT.some(t=>Math.abs(t.y1-y)<S*0.4 && Math.abs(t.x1-(left+i*pitch+S))<D*0.07);
    let bb=null;
    for(const yr of rowsY) for(let i=0;i<5;i++){ if(taken(i,yr)) continue; const x0=left+i*pitch, y0=yr+D*0.012-S; if(y0<bagTok.y1-D*0.01) continue;
      const wf=whiteBR(x0,y0); if(wf<0.03 || wf>0.5) continue;
      const sc=itemScore(P,x0,y0,S,kind); if(!bb||sc>bb.sc) bb={sc,x:x0,y:y0}; }
    if(bb && bb.sc>=thrScan){ return {t:"", x0:bb.x+S*0.42, x1:bb.x+S*1.0, y0:bb.y+S*0.7, y1:bb.y+S*0.99, h:S*0.29, cy:bb.y+S*0.845, guess:true}; /* 숫자 자리만 딱 맞게: 아이콘 끝이 섞이면 8→3처럼 틀림 */ }
    return null;
  };
  const orbTok=findItem("orb",0.74,0.8), orbSeen=!!orbTok;
  const yhTok=findItem("yohon",0.3,0.36), yhSeen=!!yhTok;
  if(!killTok){ const all=rows.flatMap(r=>r.ws.filter(isNum)).filter(x=>x!==jgTok); killTok=all.sort((a,b)=>a.cy-b.cy)[0]||null; }
  // ⑤ 숫자 칸만 잘라 여러 번 다시 읽고 가장 많이 나온 값을 고름 (149 → 1499 / 13,417 → 13,41 같은 실수 방지)
  await w.setParameters({tessedit_pageseg_mode:"7", tessedit_char_whitelist:"0123456789,:"});
  const vote=async(tok,isTime)=>{ if(!tok) return null; const b={x0:tok.x0-tok.h*0.5, x1:tok.x1+tok.h*0.6, y0:tok.y0-tok.h*0.35, y1:tok.y1+tok.h*0.35};
    const vals=[]; const first=isTime? tok.first : (tok.t? +digits(tok.t) : null); if(first!=null && !isNaN(first) && first>0) vals.push(first);
    if(tok.guess){ b.x0=tok.x0; b.x1=tok.x1; b.y0=tok.y0; b.y1=tok.y1; }
    if(P.cropped && !isTime){
      // 큰 화면에서 잘라낸 경우: 이미 키운 그림이라 더 키우면 5가 0·9로 뭉개짐 → 원래 크기 근처에서 여러 번 읽음
      await w.setParameters({tessedit_char_whitelist:"0123456789,", tessedit_pageseg_mode:"7"});
      const cs=[]; for(const sc of [0.6,0.8,1,1.5]) cs.push(grayC(P,b,sc)); for(const sc of [0.6,0.8]) for(const th of [110,140,170]) cs.push(mask(P,b,sc,th));
      for(const c of cs){ try{ const v=digits((await w.recognize(c)).data.text||""); if(v && +v>0) vals.push(+v); }catch(e){} }
      await w.setParameters({tessedit_char_whitelist:"0123456789,:"});
    } else {
    // 배율은 글자 높이 기준: 이미 큰 글자를 더 키우면 9가 0으로 뭉개짐 (글자 높이 36~60px 근처가 제일 잘 읽힘)
    const fit=px=>Math.max(0.5,Math.min(5,px/Math.max(1,tok.h)));
    const plan= isTime? [[fit(40),150],[fit(48),170],[fit(36),150],[fit(56),185],[fit(44),160]] : (tok.h>40? [[fit(40),150],[fit(32),120],[fit(48),170],[fit(40),105],[fit(56),160]] : [[3,150],[2,120],[4,170],[3,105],[5,160]]);
    if(isTime){ for(const px of [40,52]){ try{ const v=timeOf((await w.recognize(grayC(P,b,fit(px)))).data.text||""); if(v!=null) vals.push(v); }catch(e){} } }
    for(const [sc,th] of plan){ try{ const t=(await w.recognize(mask(P,b,sc,th))).data.text||"";
          if(isTime){ const v=timeOf(t); if(v!=null) vals.push(v); }
          else { const v=digits(t); if(v && +v>0) vals.push(+v); } }catch(e){} }
      // 숫자만 허용한 읽기는 5↔9·0을 헷갈릴 때가 있어서, 제한 없이 읽은 결과도 두 표 섞음
      if(!isTime){ await w.setParameters({tessedit_char_whitelist:""}); for(const [sc,th] of [[3,150],[4,140]]){ try{ const t=(await w.recognize(mask(P,b,sc,th))).data.text||""; const v=digits(t.replace(/[sS]/g,"5")); if(v && +v>0) vals.push(+v); }catch(e){} } await w.setParameters({tessedit_char_whitelist:"0123456789,:"}); }
      }
    const cnt=v=>vals.filter(x=>x===v).length; const best=vals.slice().sort((a,b)=>cnt(b)-cnt(a))[0];
    return {v:best??null, sure: best!=null && cnt(best)>=Math.max(3,Math.ceil(vals.length*0.5))}; };
  say("마릿수 확인 중…"); const K=await vote(killTok);
  say("엽전 확인 중…"); const J=await vote(jgTok);
  say("정기단 확인 중…"); const O=orbTok? await vote(orbTok) : null;
  say("요혼석 확인 중…"); const Y=yhTok? await vote(yhTok) : null;
  say("측정 시간 확인 중…"); const T= timeBox ? await vote({...timeBox, t:"", first:sec},true) : null;
  await w.setParameters({tessedit_pageseg_mode:"6", tessedit_char_whitelist:""});
  // jg = 정기단(까만 공), yj = 엽전(가방 줄 오른쪽 동전 숫자)
  const out={kills:K?K.v:null, jg:O?O.v:null, yj:J?J.v:null, yh:Y?Y.v:null, sec:(T&&T.v!=null)?T.v:sec, bag, orbSeen, yhSeen, unsure:[]};
  if(Y && !Y.sure) out.unsure.push("요혼석");
  if(K && !K.sure) out.unsure.push("마릿수"); if(O && !O.sure) out.unsure.push("정기단"); if(J && !J.sure) out.unsure.push("엽전"); if(T && !T.sure) out.unsure.push("측정 시간");
  if(out.kills==null) out.unsure.push("마릿수"); if(out.jg==null) out.unsure.push("정기단"); if(out.yj==null) out.unsure.push("엽전"); if(out.sec==null) out.unsure.push("측정 시간");
  out.unsure=[...new Set(out.unsure)];
  return out;
}

/* ---------- 화면 ---------- */
const defName=()=>{ const d=new Date(); return `사냥 ${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`; };
function curFromForm(prefix){
  const g=id=>$$(prefix+id); if(!g("Kills")) return cur;
  const kills=g("Kills").value===""?null:+g("Kills").value.replace(/[^\d]/g,""), jg=g("Jg").value===""?null:+g("Jg").value.replace(/[^\d]/g,""), sec=parseT(g("Time").value);
  const num=id=>!g(id)||g(id).value===""?null:+g(id).value.replace(/[^\d]/g,"");
  const yj=num("Yj"), yh=num("Yh");
  return {...(cur||{}), kills, jg, yj, yh, sec};
}
function statHTML(c, big){
  if(!c) return "";
  const k=rate(c.kills,c.sec), j=rate(c.jg,c.sec), y=rate(c.yj,c.sec), s2=rate(c.yh,c.sec);
  const cell=(ic,lab,v,r)=>`<div class="hu-stat"><div class="hu-lab">${ic} ${lab} <b>${fmtN(v)}</b></div><div class="hu-rates"><span><em>분당</em><b>${fmt1(r.min)}</b></span><span><em>시간당</em><b>${fmtN(r.hour)}</b></span></div></div>`;
  return `<div class="hu-stats${big?" big":""}">${cell("👹","마릿수",c.kills,k)}${cell("⚫","정기단",c.jg,j)}${cell("💎","요혼석",c.yh,s2)}${cell("🪙","엽전",c.yj,y)}</div>
    <div class="small hu-meta">⏱ 측정 ${c.sec!=null?fmtT(c.sec):"–"}${c.bag?` · 🎒 ${c.bag[0]}/${c.bag[1]}`:""}${c.sec!=null&&c.sec<60?` · <span class="hu-warn">1분 미만은 오차가 커요</span>`:""}</div>`;
}
function syncForms(){
  ["hu","hm"].forEach(p=>{ const g=id=>$$(p+id); if(!g("Kills")) return;
    if(document.activeElement!==g("Kills")) g("Kills").value=cur&&cur.kills!=null?cur.kills:"";
    if(document.activeElement!==g("Jg")) g("Jg").value=cur&&cur.jg!=null?cur.jg:"";
    if(g("Yj") && document.activeElement!==g("Yj")) g("Yj").value=cur&&cur.yj!=null?cur.yj:"";
    if(g("Yh") && document.activeElement!==g("Yh")) g("Yh").value=cur&&cur.yh!=null?cur.yh:"";
    if(document.activeElement!==g("Time")) g("Time").value=cur&&cur.sec!=null?fmtT(cur.sec):"";
    if(g("Name") && !g("Name").value) g("Name").value=defName();
    const st=g("Calc"); if(st) st.innerHTML=statHTML(cur, p==="hu");
    const form=g("Form"); if(form) form.hidden=!cur;
  });
}
function setState(t,mood){ ["huState","hmState"].forEach(id=>{ const el=$$(id); if(el){ el.innerHTML=t||""; el.hidden=!t; } }); if(mood) ["huKk","hmKk"].forEach(id=>{ const el=$$(id); if(el) el.innerHTML=kk(mood); }); }
async function scan(files){
  files=[...(files||[])].filter(f=>f&&f.type&&f.type.startsWith("image/")); if(!files.length||busy) return;
  busy=true; setState("📥 캡처를 받았어요… (처음 한 번은 글자 인식 준비로 조금 걸려요)","surprised");
  ["huDrop","hmDrop"].forEach(id=>$$(id)?.classList.add("busy"));
  try{
    const r=await readImage(files[0], t=>setState("🔍 "+t));
    cur={...r};
    ["huName","hmName"].forEach(id=>{ const el=$$(id); if(el) el.value=defName(); });
    syncForms();
    const miss=r.unsure;
    if(r.kills==null && r.jg==null && r.yj==null && r.yh==null){ setState("🙈 숫자를 못 찾았어요. 측정 창(마릿수·가방·시간)이 다 보이게 다시 찍어 주세요.","sad"); }
    else setState((miss.length?`✨ 읽었어요! <span class="hu-unsure">확인해 주세요: ${miss.join(", ")}</span> 틀리면 칸을 고친 뒤 저장하세요.`:"✨ 다 읽었어요! 이름을 붙여 <b>저장</b>하면 기록에 남아요.")+((r.orbSeen&&r.yhSeen)?"":` <span class="small">${[!r.orbSeen&&"⚫ 정기단(까만 공)",!r.yhSeen&&"💎 요혼석(청록 보석)"].filter(Boolean).join("·")} 칸은 못 찾아서 비워 뒀어요. 아직 안 주웠으면 0, 있으면 숫자를 넣어 주세요.</span>`), miss.length?"happy":"excited");
  }catch(e){ setState("읽지 못했어요: "+(e.message||e),"sad"); }
  finally{ busy=false; ["huDrop","hmDrop"].forEach(id=>$$(id)?.classList.remove("busy")); }
}
function saveRec(prefix){
  const c=curFromForm(prefix); if(!c || c.sec==null || c.sec<=0 || (c.kills==null && c.jg==null && c.yj==null)){ setState("측정 시간과 마릿수(또는 정기단)를 넣어 주세요","sad"); return; }
  const name=(($$(prefix+"Name")||{}).value||"").trim().slice(0,30)||defName();
  const prevAvg=avg("kills");
  const rec={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6), t:Date.now(), name, kills:c.kills, jg:c.jg, yj:c.yj??null, yh:c.yh??null, sec:c.sec, bag:c.bag||null, v:2};
  const prevLast=H.recs.slice().sort((x,y)=>y.t-x.t)[0];
  H.recs.push(rec); H.recs=H.recs.slice(-300); if(prevLast){ H.mcA=prevLast.id; H.mcB=rec.id; } save();   // 미니 비교: 방금 기록 vs 바로 전 기록
  const kh=rate(rec.kills,rec.sec).hour; let line=`💾 “${e_(name)}” 저장했어요.`;
  if(prevAvg && kh){ const p=Math.round((kh-prevAvg)/prevAvg*100); line+= p>=0? ` 평균보다 시간당 마릿수 <b>+${p}%</b> 👍` : ` 평균보다 시간당 마릿수 <b>${p}%</b>`; }
  if(isBest(rec,"kills")) line+=" 🏆 시간당 마릿수 최고 기록!";
  setState(line, isBest(rec,"kills")?"cheer":"happy");
  cur=null; ["huName","hmName"].forEach(id=>{ const el=$$(id); if(el) el.value=""; }); syncForms(); renderList();
  try{ if(typeof alBeep==="function") alBeep(2); }catch(e){}
}
const hourOf=(r,key)=>rate(r[key],r.sec).hour;
function avg(key){ const v=H.recs.map(r=>hourOf(r,key)).filter(x=>x!=null&&isFinite(x)); return v.length? v.reduce((a,b)=>a+b,0)/v.length : null; }
function isBest(rec,key){ const v=hourOf(rec,key); if(v==null) return false; return H.recs.every(r=>r===rec || (hourOf(r,key)??-1)<=v); }
function renderList(){
  const box=$$("huList");
  const list=H.recs.slice(); const sk={new:(a,b)=>b.t-a.t, kills:(a,b)=>(hourOf(b,"kills")??-1)-(hourOf(a,"kills")??-1), jg:(a,b)=>(hourOf(b,"jg")??-1)-(hourOf(a,"jg")??-1), yj:(a,b)=>(hourOf(b,"yj")??-1)-(hourOf(a,"yj")??-1), yh:(a,b)=>(hourOf(b,"yh")??-1)-(hourOf(a,"yh")??-1)}[H.sort]||((a,b)=>b.t-a.t); list.sort(sk);
  const mk=Math.max(1,...H.recs.map(r=>hourOf(r,"kills")||0)), mj=Math.max(1,...H.recs.map(r=>hourOf(r,"jg")||0)), my=Math.max(1,...H.recs.map(r=>hourOf(r,"yj")||0)), mh=Math.max(1,...H.recs.map(r=>hourOf(r,"yh")||0));
  const bk=H.recs.slice().sort((a,b)=>(hourOf(b,"kills")??-1)-(hourOf(a,"kills")??-1))[0], bj=H.recs.filter(r=>hourOf(r,"jg")).sort((a,b)=>(hourOf(b,"jg")??-1)-(hourOf(a,"jg")??-1))[0];
  if(box){
    $$("huCount") && ($$("huCount").textContent=H.recs.length?`${H.recs.length}개`:"");
    const ak=avg("kills"), aj=avg("jg"), ay=avg("yj"), ah=avg("yh");
    $$("huAvg") && ($$("huAvg").innerHTML = H.recs.length? `평균 시간당 · 👹 <b>${fmtN(ak)}</b>마리 · ⚫ <b>${fmtN(aj)}</b>${ah!=null?` · 💎 <b>${fmtN(ah)}</b>`:""}${ay!=null?` · 🪙 <b>${fmtN(ay)}</b>`:""}` : "");
    box.innerHTML = list.length ? list.map(r=>{ const k=rate(r.kills,r.sec), j=rate(r.jg,r.sec), y=rate(r.yj,r.sec), yv=rate(r.yh,r.sec), d=new Date(r.t);
      return `<div class="hu-rec" data-id="${r.id}">
        <div class="hu-rec-top"><b class="hu-name">${e_(r.name)}</b>${r===bk&&H.recs.length>1?`<span class="hu-best">🏆 마릿수 최고</span>`:""}${r===bj&&H.recs.length>1?`<span class="hu-best jg">🏆 정기단 최고</span>`:""}
          <span class="hu-date">${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")} · ⏱ ${fmtT(r.sec)}</span>
          <span class="hu-acts"><button class="btn2 hu-cmpb${(H.cmp||[]).includes(r.id)?" on":""}" data-hu="cmp" title="비교에 넣기/빼기" aria-pressed="${(H.cmp||[]).includes(r.id)}">⚖️ 비교</button><button class="btn2" data-hu="rename" title="이름 바꾸기">✏️</button><button class="btn2" data-hu="del" title="지우기">🗑</button></span></div>
        <div class="hu-bars">
          <div class="hu-bar"><span class="hu-bl">👹 ${fmtN(r.kills)}마리</span><i><u style="width:${Math.max(2,(k.hour||0)/mk*100)}%"></u></i><span class="hu-bv">분당 <b>${fmt1(k.min)}</b> · 시간당 <b>${fmtN(k.hour)}</b></span></div>
          <div class="hu-bar jg"><span class="hu-bl">⚫ ${fmtN(r.jg)}</span><i><u style="width:${Math.max(2,(j.hour||0)/mj*100)}%"></u></i><span class="hu-bv">분당 <b>${fmt1(j.min)}</b> · 시간당 <b>${fmtN(j.hour)}</b></span></div>
          ${r.yh!=null?`<div class="hu-bar yh"><span class="hu-bl">💎 ${fmtN(r.yh)}</span><i><u style="width:${Math.max(2,(yv.hour||0)/mh*100)}%"></u></i><span class="hu-bv">분당 <b>${fmt1(yv.min)}</b> · 시간당 <b>${fmtN(yv.hour)}</b></span></div>`:""}
          ${r.yj!=null?`<div class="hu-bar yj"><span class="hu-bl">🪙 ${fmtN(r.yj)}</span><i><u style="width:${Math.max(2,(y.hour||0)/my*100)}%"></u></i><span class="hu-bv">분당 <b>${fmt1(y.min)}</b> · 시간당 <b>${fmtN(y.hour)}</b></span></div>`:""}
        </div></div>`; }).join("")
      : `<div class="hu-empty">${typeof kkSay==="function"?kkSay("sleepy","아직 기록이 없어요. 측정 창 캡처를 넣어 봐!"):"아직 기록이 없어요"}</div>`;
  }
  renderCmp(); renderMiniCmp();
  const mini=$$("hmRecent");
  if(mini) mini.innerHTML = H.recs.length ? H.recs.slice().sort((a,b)=>b.t-a.t).slice(0,3).map(r=>`<div class="hm-row"><b>${e_(r.name)}</b><span>👹 시간당 <b>${fmtN(hourOf(r,"kills"))}</b></span><span>⚫ 시간당 <b>${fmtN(hourOf(r,"jg"))}</b></span>${r.yh!=null?`<span>💎 시간당 <b>${fmtN(hourOf(r,"yh"))}</b></span>`:""}</div>`).join("") : `<div class="small">저장한 기록이 여기 보여요</div>`;
}
/* ---------- ⚖️ 기록 비교 ---------- */
const MET=[["kills","👹","마릿수"],["jg","⚫","정기단"],["yh","💎","요혼석"],["yj","🪙","엽전"]];
const CMP_MAX=6;
const cmpRecs=()=>(H.cmp||[]).map(id=>H.recs.find(r=>r.id===id)).filter(Boolean);
function toggleCmp(id){ H.cmp=(H.cmp||[]).filter(x=>H.recs.some(r=>r.id===x));
  if(H.cmp.includes(id)) H.cmp=H.cmp.filter(x=>x!==id); else { H.cmp.push(id); if(H.cmp.length>CMP_MAX) H.cmp=H.cmp.slice(-CMP_MAX); }
  save(); renderList(); if(H.cmp.length>=2) $$("huCmp")?.scrollIntoView({behavior:"smooth",block:"nearest"}); }
const pctHTML=(v,base)=>{ if(v==null||base==null||!isFinite(v)||!isFinite(base)||base<=0) return ""; const p=Math.round((v-base)/base*100);
  return p===0? `<span class="hc-eq">±0%</span>` : p>0? `<span class="hc-up">▲ ${p}%</span>` : `<span class="hc-dn">▼ ${-p}%</span>`; };
const dstr=r=>{ const d=new Date(r.t); return `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`; };
function renderCmp(){
  let box=$$("huCmp");
  if(!box){ const list=$$("huList"), head=list && list.parentNode.querySelector(".hu-head"); if(!list) return; box=list.ownerDocument.createElement("div"); box.id="huCmp"; box.className="hu-cmp"; (head||list).before(box); box.addEventListener("click",onCmpClick); }
  if(H.recs.length<2){ box.hidden=true; return; } box.hidden=false;
  const rs=cmpRecs();
  const tools=`<span class="hu-cmp-tools"><button class="btn2" data-hc="recent2">최근 2개</button><button class="btn2" data-hc="best">🏆 최고 vs 최근</button>${rs.length?`<button class="btn2" data-hc="clear">비우기</button>`:""}</span>`;
  if(rs.length<2){ box.innerHTML=`<div class="hu-cmp-head"><h3>⚖️ 기록 비교</h3>${tools}</div><p class="small hu-cmp-hint">${rs.length? `<b>${e_(rs[0].name)}</b> 골랐어요. 하나 더 고르면 바로 비교해요.` : `아래 기록의 <b>⚖️ 비교</b>를 2개 이상 누르거나, 위 버튼으로 바로 비교해 보세요. (최대 ${CMP_MAX}개)`}</p>`; return; }
  const base=rs[0];
  const rows=MET.filter(([k])=>rs.some(r=>r[k]!=null)).map(([k,ic,lab])=>{
    const hs=rs.map(r=>hourOf(r,k)), mx=Math.max(...hs.filter(v=>v!=null&&isFinite(v)),0);
    return `<tr><th>${ic} ${lab}<small>시간당</small></th>${rs.map((r,i)=>{ const v=hs[i], m=rate(r[k],r.sec).min, top=v!=null&&mx>0&&v===mx&&rs.length>1;
      return `<td class="${top?"top":""}${i===0?" base":""}"><b>${fmtN(v)}</b>${top?`<span class="hc-crown">🏆</span>`:""}<small>분당 ${fmt1(m)}</small>${i>0?pctHTML(v,hourOf(base,k)):""}<i class="hc-bar"><u style="width:${v&&mx?Math.max(3,v/mx*100):0}%"></u></i></td>`; }).join("")}</tr>`; }).join("");
  box.innerHTML=`<div class="hu-cmp-head"><h3>⚖️ 기록 비교 <span class="small">${rs.length}개</span></h3>${tools}</div>
    <p class="small hu-cmp-hint">첫 칸이 <b>기준</b>이에요. 다른 기록 이름을 누르면 그 기록이 기준이 돼요. ▲▼는 기준보다 시간당 몇 % 많고 적은지예요.</p>
    <div class="hu-cmp-scroll"><table class="hu-cmp-t"><thead><tr><th></th>${rs.map((r,i)=>`<th class="${i===0?"base":""}"><button class="hc-name" data-hc="base" data-id="${r.id}" title="기준으로">${e_(r.name)}</button>${i===0?`<em class="hc-basetag">기준</em>`:""}<button class="hc-x" data-hc="rm" data-id="${r.id}" title="비교에서 빼기">✕</button><small>${dstr(r)} · ⏱ ${fmtT(r.sec)}</small></th>`).join("")}</tr></thead>
    <tbody>${rows}</tbody></table></div>`;
}
function onCmpClick(ev){
  const b=ev.target.closest("[data-hc]"); if(!b) return; const a=b.dataset.hc, id=b.dataset.id;
  const byNew=H.recs.slice().sort((x,y)=>y.t-x.t);
  if(a==="recent2") H.cmp=byNew.slice(0,2).map(r=>r.id).reverse();
  if(a==="best"){ const best=H.recs.slice().sort((x,y)=>(hourOf(y,"kills")??-1)-(hourOf(x,"kills")??-1))[0], last=byNew[0]; H.cmp= best===last? byNew.slice(0,2).map(r=>r.id) : [best.id,last.id]; }
  if(a==="clear") H.cmp=[];
  if(a==="rm") H.cmp=(H.cmp||[]).filter(x=>x!==id);
  if(a==="base") H.cmp=[id,...(H.cmp||[]).filter(x=>x!==id)];
  save(); renderList();
}
// 미니: 두 기록(A·B)을 골라 한눈에
function renderMiniCmp(){
  let box=$$("hmCmp");
  if(!box){ const rec=$$("hmRecent"); if(!rec) return; box=rec.ownerDocument.createElement("div"); box.id="hmCmp"; box.className="hm-cmp"; rec.after(box);
    box.addEventListener("change",e=>{ const s=e.target.closest("select[data-hm]"); if(!s) return; H[s.dataset.hm==="a"?"mcA":"mcB"]=s.value; save(); renderMiniCmp(); });
    box.addEventListener("click",e=>{ const b=e.target.closest("[data-hmc]"); if(!b) return; if(b.dataset.hmc==="swap"){ const t=H.mcA; H.mcA=H.mcB; H.mcB=t; save(); renderMiniCmp(); } }); }
  if(H.recs.length<2){ box.innerHTML=""; box.hidden=true; return; } box.hidden=false;
  const byNew=H.recs.slice().sort((x,y)=>y.t-x.t), has=id=>H.recs.some(r=>r.id===id);
  if(!has(H.mcA)) H.mcA=byNew[1].id; if(!has(H.mcB) || H.mcB===H.mcA) H.mcB=(byNew.find(r=>r.id!==H.mcA)||byNew[0]).id;
  const A=H.recs.find(r=>r.id===H.mcA), B=H.recs.find(r=>r.id===H.mcB);
  const opt=sel=>byNew.map(r=>`<option value="${r.id}"${r.id===sel?" selected":""}>${e_(r.name)} · ${dstr(r)}</option>`).join("");
  const rows=MET.filter(([k])=>A[k]!=null||B[k]!=null).map(([k,ic,lab])=>{ const a=hourOf(A,k), b=hourOf(B,k);
    return `<div class="hmc-row"><span class="hmc-l">${ic} ${lab}</span><b>${fmtN(a)}</b><b>${fmtN(b)}</b><span class="hmc-d">${pctHTML(b,a)}</span></div>`; }).join("");
  box.innerHTML=`<div class="hmc-head">⚖️ 비교 <span class="small">시간당</span><button class="btn2 hmc-swap" data-hmc="swap" title="A·B 바꾸기">⇄</button></div>
    <div class="hmc-sel"><label>A<select data-hm="a">${opt(H.mcA)}</select></label><label>B<select data-hm="b">${opt(H.mcB)}</select></label></div>
    <div class="hmc-row hmc-cap"><span></span><span>A</span><span>B</span><span>B−A</span></div>${rows}`;
}
function onListClick(ev){
  const b=ev.target.closest("[data-hu]"); if(!b) return; const id=b.closest("[data-id]")?.dataset.id; const r=H.recs.find(x=>x.id===id); if(!r) return;
  if(b.dataset.hu==="del"){ if(!b.dataset.armed){ b.dataset.armed="1"; b.textContent="한 번 더"; setTimeout(()=>{ b.dataset.armed=""; b.textContent="🗑"; },2500); return; } H.recs=H.recs.filter(x=>x!==r); H.cmp=(H.cmp||[]).filter(x=>x!==r.id); save(); renderList(); }
  if(b.dataset.hu==="cmp"){ toggleCmp(r.id); }
  if(b.dataset.hu==="rename"){ const n=prompt("기록 이름", r.name); if(n!=null && n.trim()){ r.name=n.trim().slice(0,30); save(); renderList(); } }
}
function bind(){
  // 큰 화면
  $$("huBtn")?.addEventListener("click",()=>$$("huFile").click());
  $$("huFile")?.addEventListener("change",e=>{ scan(e.target.files); e.target.value=""; });
  $$("hmBtn")?.addEventListener("click",()=>$$("hmFile").click());
  $$("hmFile")?.addEventListener("change",e=>{ scan(e.target.files); e.target.value=""; });
  ["huDrop","hmDrop"].forEach(id=>{ const el=$$(id); if(!el) return;
    el.addEventListener("dragover",e=>{ e.preventDefault(); el.classList.add("over"); });
    el.addEventListener("dragleave",()=>el.classList.remove("over"));
    el.addEventListener("drop",e=>{ e.preventDefault(); el.classList.remove("over"); scan(e.dataTransfer.files); }); });
  ["hu","hm"].forEach(p=>{ ["Kills","Jg","Yh","Yj","Time"].forEach(f=>$$(p+f)?.addEventListener("input",()=>{ cur=curFromForm(p); const st=$$(p+"Calc"); if(st) st.innerHTML=statHTML(cur,p==="hu"); const o=p==="hu"?"hm":"hu"; const oc=$$(o+"Calc"); if(oc) oc.innerHTML=statHTML(cur,o==="hu"); }));
    $$(p+"Save")?.addEventListener("click",()=>saveRec(p)); $$(p+"Name")?.addEventListener("keydown",e=>{ if(e.key==="Enter") saveRec(p); });
    $$(p+"Cancel")?.addEventListener("click",()=>{ cur=null; syncForms(); setState(""); }); });
  $$("huManual")?.addEventListener("click",()=>{ cur={kills:null,jg:null,yh:null,yj:null,sec:null}; syncForms(); $$("huKills")?.focus(); });
  $$("huList")?.addEventListener("click",onListClick);
  document.querySelectorAll("[data-husort]").forEach(b=>b.addEventListener("click",()=>{ H.sort=b.dataset.husort; save(); document.querySelectorAll("[data-husort]").forEach(x=>x.setAttribute("aria-pressed",x===b)); renderList(); }));
  document.querySelectorAll("[data-husort]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.husort===H.sort));
  // 붙여넣기: 📊 사냥 탭을 보고 있거나, 미니 창에서 📊 사냥을 보고 있을 때
  let lastMiniHunt=0;
  $$("hmPane")?.addEventListener("pointerdown",()=>{ lastMiniHunt=Date.now(); });
  const wantPaste=(inPip)=>{ const tab=document.body.dataset.tab==="hunt"; let mini=false, pip=false;
    try{ const mods=(typeof mmMods==="function")?mmMods():[]; mini=(typeof miniOpen==="function" && miniOpen()) && mods.includes("hunt") && (!mods.includes("price") || Date.now()-lastMiniHunt<60000); pip=(typeof pipWin!=="undefined" && !!pipWin); }catch(e){}
    return inPip ? mini : (tab || (mini && !pip)); };
  const onPaste=(inPip)=>e=>{ const fs=[...(e.clipboardData?.files||[])].filter(f=>f.type.startsWith("image/")); if(fs.length && wantPaste(inPip)){ e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation(); scan(fs); } };
  document.addEventListener("paste",onPaste(false),true);
  // 미니 창이 따로 떠 있으면(PC) 그 창의 붙여넣기도 받기
  setInterval(()=>{ try{ if(typeof pipWin!=="undefined" && pipWin && !pipWin.__huntPaste){ pipWin.__huntPaste=1; pipWin.document.addEventListener("paste",onPaste(true),true); } }catch(e){} },800);
  if($$("huKk")) $$("huKk").innerHTML=kk("happy"); if($$("hmKk")) $$("hmKk").innerHTML=kk("happy");
  renderList(); syncForms();
}
window.huntScan=scan; window.huntRead=readImage;
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",bind); else bind();
})();
