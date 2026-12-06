/* ===================== 📊 깨비 사냥 기록 =====================
   사냥 측정 화면 캡처 → 마릿수·정기단·측정 시간을 읽어 분당/시간당으로 계산하고, 이름을 붙여 저장해요.
   큰 화면(📊 사냥 탭)과 깨비 미니(📊 사냥)에서 모두 캡처를 넣을 수 있어요. */
(function(){
"use strict";
const HK="dk-hunt-v1";
let H={recs:[], sort:"new"};
try{ const r=JSON.parse(localStorage.getItem(HK)||"null"); if(r&&typeof r==="object") H={...H,...r, recs:Array.isArray(r.recs)?r.recs.slice(-300):[]}; }catch(e){}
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
  return {W,H:Hh,orig:new Uint8ClampedArray(d)};
}
// 흰 글씨만 남겨 흰 바탕 검은 글씨로 (영역·배율·밝기 기준을 바꿔 여러 번 읽기용)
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
async function readImage(file,onStep){
  const w=await getWorker(); const P=await prep(file);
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
  // ① 측정 시간 (00:02:12)
  let sec=null, timeBox=null;
  for(const r of rows){ const txt=r.ws.map(x=>x.t).join(""); const m=txt.match(TIME_RE); if(m){ sec=(+m[1])*3600+(+m[2])*60+(+m[3]); const tw=r.ws.filter(x=>/[:;]/.test(x.t)||/^\d{2}$/.test(x.t)); timeBox={x0:Math.min(...tw.map(x=>x.x0)), x1:Math.max(...tw.map(x=>x.x1)), y0:Math.min(...tw.map(x=>x.y0)), y1:Math.max(...tw.map(x=>x.y1)), h:r.h}; break; } }
  // ② 가방 (135/450) — 이 줄 오른쪽이 정기단
  let bag=null, bagRow=null, bagTok=null;
  for(const r of rows){ const t=r.ws.find(x=>/(\d+)\s*\/\s*(\d+)/.test(x.t)); if(t){ const m=t.t.match(/(\d+)\s*\/\s*(\d+)/); bag=[+m[1],+m[2]]; bagRow=r; bagTok=t; break; } }
  const isNum=x=>digits(x.t).length>=1 && !/[:\/]/.test(x.t);
  // ③ 마릿수 = 맨 위 줄(가방 줄보다 위)의 숫자
  let killTok=null;
  const upper=rows.filter(r=>(!bagRow || r.cy<bagRow.cy-bagRow.h*0.8) && (!timeBox || r.cy<timeBox.y0));
  for(const r of upper){ const n=r.ws.filter(isNum).sort((a,b)=>b.x1-a.x1)[0]; if(n){ killTok=n; break; } }
  // ④ 정기단 = 가방 줄의 오른쪽 숫자 (없으면 마릿수 아래 줄에서 가장 큰 숫자)
  let jgTok=null;
  if(bagRow) jgTok=bagRow.ws.filter(x=>isNum(x) && x!==bagTok && x.x0>bagTok.x1).sort((a,b)=>digits(b.t).length-digits(a.t).length)[0]||null;
  if(!jgTok){ const below=rows.filter(r=>killTok? r.cy>killTok.cy+killTok.h : true).flatMap(r=>r.ws.filter(isNum)).filter(x=>x!==killTok && digits(x.t).length>=3); jgTok=below.sort((a,b)=>+digits(b.t)-+digits(a.t))[0]||null; }
  if(bagRow && !jgTok){ const y0=bagTok.y0-bagTok.h*0.3, y1=bagTok.y1+bagTok.h*0.3; jgTok={t:"", x0:bagTok.x1+(P.W-bagTok.x1)*0.35, x1:P.W-2, y0, y1, h:bagTok.h, cy:(y0+y1)/2, guess:true}; }
  if(!killTok){ const all=rows.flatMap(r=>r.ws.filter(isNum)).filter(x=>x!==jgTok); killTok=all.sort((a,b)=>a.cy-b.cy)[0]||null; }
  // ⑤ 숫자 칸만 잘라 여러 번 다시 읽고 가장 많이 나온 값을 고름 (149 → 1499 / 13,417 → 13,41 같은 실수 방지)
  await w.setParameters({tessedit_pageseg_mode:"7", tessedit_char_whitelist:"0123456789,:"});
  const vote=async(tok,isTime)=>{ if(!tok) return null; const b={x0:tok.x0-tok.h*0.5, x1:tok.x1+tok.h*0.6, y0:tok.y0-tok.h*0.35, y1:tok.y1+tok.h*0.35};
    const vals=[]; const first=isTime? tok.first : (tok.t? +digits(tok.t) : null); if(first!=null && !isNaN(first) && first>0) vals.push(first);
    if(tok.guess){ b.x0=tok.x0; b.x1=tok.x1; }
    for(const [sc,th] of (isTime? [[3,150],[4,170],[2,150],[3,185]] : [[3,150],[2,120],[4,170],[3,105]])){ try{ const t=(await w.recognize(mask(P,b,sc,th))).data.text||"";
        if(isTime){ const m=t.replace(/\s/g,"").match(TIME_RE)||t.replace(/\s/g,"").match(/(\d{1,2})[:;](\d{2})[:;](\d{2})/); if(m) vals.push((+m[1])*3600+(+m[2])*60+(+m[3])); }
        else { const v=digits(t); if(v) vals.push(+v); } }catch(e){} }
    const cnt=v=>vals.filter(x=>x===v).length; const best=vals.slice().sort((a,b)=>cnt(b)-cnt(a))[0];
    return {v:best??null, sure: best!=null && cnt(best)>=3}; };
  say("마릿수 확인 중…"); const K=await vote(killTok);
  say("정기단 확인 중…"); const J=await vote(jgTok);
  say("측정 시간 확인 중…"); const T= timeBox ? await vote({...timeBox, t:"", first:sec},true) : null;
  await w.setParameters({tessedit_pageseg_mode:"6", tessedit_char_whitelist:""});
  const out={kills:K?K.v:null, jg:J?J.v:null, sec:(T&&T.v!=null)?T.v:sec, bag, unsure:[]};
  if(K && !K.sure) out.unsure.push("마릿수"); if(J && !J.sure) out.unsure.push("정기단"); if(T && !T.sure) out.unsure.push("측정 시간");
  if(out.kills==null) out.unsure.push("마릿수"); if(out.jg==null) out.unsure.push("정기단"); if(out.sec==null) out.unsure.push("측정 시간");
  out.unsure=[...new Set(out.unsure)];
  return out;
}

/* ---------- 화면 ---------- */
const defName=()=>{ const d=new Date(); return `사냥 ${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`; };
function curFromForm(prefix){
  const g=id=>$$(prefix+id); if(!g("Kills")) return cur;
  const kills=g("Kills").value===""?null:+g("Kills").value.replace(/[^\d]/g,""), jg=g("Jg").value===""?null:+g("Jg").value.replace(/[^\d]/g,""), sec=parseT(g("Time").value);
  return {...(cur||{}), kills, jg, sec};
}
function statHTML(c, big){
  if(!c) return "";
  const k=rate(c.kills,c.sec), j=rate(c.jg,c.sec);
  const cell=(ic,lab,v,r)=>`<div class="hu-stat"><div class="hu-lab">${ic} ${lab} <b>${fmtN(v)}</b></div><div class="hu-rates"><span><em>분당</em><b>${fmt1(r.min)}</b></span><span><em>시간당</em><b>${fmtN(r.hour)}</b></span></div></div>`;
  return `<div class="hu-stats${big?" big":""}">${cell("👹","마릿수",c.kills,k)}${cell("🪙","정기단",c.jg,j)}</div>
    <div class="small hu-meta">⏱ 측정 ${c.sec!=null?fmtT(c.sec):"–"}${c.bag?` · 🎒 ${c.bag[0]}/${c.bag[1]}`:""}${c.sec!=null&&c.sec<60?` · <span class="hu-warn">1분 미만은 오차가 커요</span>`:""}</div>`;
}
function syncForms(){
  ["hu","hm"].forEach(p=>{ const g=id=>$$(p+id); if(!g("Kills")) return;
    if(document.activeElement!==g("Kills")) g("Kills").value=cur&&cur.kills!=null?cur.kills:"";
    if(document.activeElement!==g("Jg")) g("Jg").value=cur&&cur.jg!=null?cur.jg:"";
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
    if(r.kills==null && r.jg==null){ setState("🙈 숫자를 못 찾았어요. 측정 창(마릿수·가방·시간)이 다 보이게 다시 찍어 주세요.","sad"); }
    else setState(miss.length?`✨ 읽었어요! <span class="hu-unsure">확인해 주세요: ${miss.join(", ")}</span> 틀리면 칸을 고친 뒤 저장하세요.`:"✨ 다 읽었어요! 이름을 붙여 <b>저장</b>하면 기록에 남아요.", miss.length?"happy":"excited");
  }catch(e){ setState("읽지 못했어요: "+(e.message||e),"sad"); }
  finally{ busy=false; ["huDrop","hmDrop"].forEach(id=>$$(id)?.classList.remove("busy")); }
}
function saveRec(prefix){
  const c=curFromForm(prefix); if(!c || c.sec==null || c.sec<=0 || (c.kills==null && c.jg==null)){ setState("측정 시간과 마릿수(또는 정기단)를 넣어 주세요","sad"); return; }
  const name=(($$(prefix+"Name")||{}).value||"").trim().slice(0,30)||defName();
  const prevAvg=avg("kills");
  const rec={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6), t:Date.now(), name, kills:c.kills, jg:c.jg, sec:c.sec, bag:c.bag||null};
  H.recs.push(rec); H.recs=H.recs.slice(-300); save();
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
  const list=H.recs.slice(); const sk={new:(a,b)=>b.t-a.t, kills:(a,b)=>(hourOf(b,"kills")??-1)-(hourOf(a,"kills")??-1), jg:(a,b)=>(hourOf(b,"jg")??-1)-(hourOf(a,"jg")??-1)}[H.sort]||((a,b)=>b.t-a.t); list.sort(sk);
  const mk=Math.max(1,...H.recs.map(r=>hourOf(r,"kills")||0)), mj=Math.max(1,...H.recs.map(r=>hourOf(r,"jg")||0));
  const bk=H.recs.slice().sort((a,b)=>(hourOf(b,"kills")??-1)-(hourOf(a,"kills")??-1))[0], bj=H.recs.slice().sort((a,b)=>(hourOf(b,"jg")??-1)-(hourOf(a,"jg")??-1))[0];
  if(box){
    $$("huCount") && ($$("huCount").textContent=H.recs.length?`${H.recs.length}개`:"");
    const ak=avg("kills"), aj=avg("jg");
    $$("huAvg") && ($$("huAvg").innerHTML = H.recs.length? `평균 시간당 · 👹 <b>${fmtN(ak)}</b>마리 · 🪙 <b>${fmtN(aj)}</b>` : "");
    box.innerHTML = list.length ? list.map(r=>{ const k=rate(r.kills,r.sec), j=rate(r.jg,r.sec), d=new Date(r.t);
      return `<div class="hu-rec" data-id="${r.id}">
        <div class="hu-rec-top"><b class="hu-name">${e_(r.name)}</b>${r===bk&&H.recs.length>1?`<span class="hu-best">🏆 마릿수 최고</span>`:""}${r===bj&&H.recs.length>1?`<span class="hu-best jg">🏆 정기단 최고</span>`:""}
          <span class="hu-date">${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")} · ⏱ ${fmtT(r.sec)}</span>
          <span class="hu-acts"><button class="btn2" data-hu="rename" title="이름 바꾸기">✏️</button><button class="btn2" data-hu="del" title="지우기">🗑</button></span></div>
        <div class="hu-bars">
          <div class="hu-bar"><span class="hu-bl">👹 ${fmtN(r.kills)}마리</span><i><u style="width:${Math.max(2,(k.hour||0)/mk*100)}%"></u></i><span class="hu-bv">분당 <b>${fmt1(k.min)}</b> · 시간당 <b>${fmtN(k.hour)}</b></span></div>
          <div class="hu-bar jg"><span class="hu-bl">🪙 ${fmtN(r.jg)}</span><i><u style="width:${Math.max(2,(j.hour||0)/mj*100)}%"></u></i><span class="hu-bv">분당 <b>${fmt1(j.min)}</b> · 시간당 <b>${fmtN(j.hour)}</b></span></div>
        </div></div>`; }).join("")
      : `<div class="hu-empty">${typeof kkSay==="function"?kkSay("sleepy","아직 기록이 없어요. 측정 창 캡처를 넣어 봐!"):"아직 기록이 없어요"}</div>`;
  }
  const mini=$$("hmRecent");
  if(mini) mini.innerHTML = H.recs.length ? H.recs.slice().sort((a,b)=>b.t-a.t).slice(0,3).map(r=>`<div class="hm-row"><b>${e_(r.name)}</b><span>👹 시간당 <b>${fmtN(hourOf(r,"kills"))}</b></span><span>🪙 시간당 <b>${fmtN(hourOf(r,"jg"))}</b></span></div>`).join("") : `<div class="small">저장한 기록이 여기 보여요</div>`;
}
function onListClick(ev){
  const b=ev.target.closest("[data-hu]"); if(!b) return; const id=b.closest("[data-id]")?.dataset.id; const r=H.recs.find(x=>x.id===id); if(!r) return;
  if(b.dataset.hu==="del"){ if(!b.dataset.armed){ b.dataset.armed="1"; b.textContent="한 번 더"; setTimeout(()=>{ b.dataset.armed=""; b.textContent="🗑"; },2500); return; } H.recs=H.recs.filter(x=>x!==r); save(); renderList(); }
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
  ["hu","hm"].forEach(p=>{ ["Kills","Jg","Time"].forEach(f=>$$(p+f)?.addEventListener("input",()=>{ cur=curFromForm(p); const st=$$(p+"Calc"); if(st) st.innerHTML=statHTML(cur,p==="hu"); const o=p==="hu"?"hm":"hu"; const oc=$$(o+"Calc"); if(oc) oc.innerHTML=statHTML(cur,o==="hu"); }));
    $$(p+"Save")?.addEventListener("click",()=>saveRec(p)); $$(p+"Name")?.addEventListener("keydown",e=>{ if(e.key==="Enter") saveRec(p); });
    $$(p+"Cancel")?.addEventListener("click",()=>{ cur=null; syncForms(); setState(""); }); });
  $$("huManual")?.addEventListener("click",()=>{ cur={kills:null,jg:null,sec:null}; syncForms(); $$("huKills")?.focus(); });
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
