/* ===================== 📌 이번 주 패치 한눈에 (팝업) =====================
   config.js의 weekly(길드 파일은 window.__WEEKLY)를 앱을 열자마자 팝업으로 보여줘요.
   pages로 여러 쪽(예: 라이브 요약 / 공식 점검 공지)을 넣으면 위쪽 탭으로 넘겨 봐요.
   '확인했어요'를 누르면 같은 주 소식은 다시 안 떠요. 공지 탭 맨 위에도 같은 내용이 고정돼요. */
(function(){
"use strict";
const W=(window.APP_CONFIG&&APP_CONFIG.weekly)||window.__WEEKLY||null;
if(!W || !W.id) return;
const PAGES=Array.isArray(W.pages)&&W.pages.length? W.pages : (Array.isArray(W.sections)? [{tab:"", sub:W.sub, sections:W.sections}] : []);
if(!PAGES.length) return;
const KEY="dk-weekly-seen";
const e_=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const rich=t=>e_(t).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>");          // **굵게**
const seen=()=>{ try{ return localStorage.getItem(KEY)===W.id; }catch(e){ return false; } };
// 항목 "이름|내용" → 왼쪽에 이름표, 오른쪽에 짧은 내용 (읽기 쉽게 한 줄에 하나씩)
const item=i=>{ const k=String(i).indexOf("|"); return k>0? `<li class="wk-kv"><span class="wk-k">${e_(i.slice(0,k))}</span><span class="wk-v">${rich(i.slice(k+1))}</span></li>` : `<li class="wk-kv wk-only"><span class="wk-v">${rich(i)}</span></li>`; };
const pageHTML=p=>`${p.note?`<p class="wk-note">${rich(p.note)}</p>`:""}${(p.sections||[]).map(s=>`<section class="wk-sec${s.hot?" hot":""}${s.warn?" warn":""}"><h3>${e_(s.h)}</h3><ul>${(s.items||[]).map(item).join("")}</ul></section>`).join("")}`;
const tabsHTML=cur=>PAGES.length>1? `<div class="wk-tabs" role="tablist">${PAGES.map((p,i)=>`<button role="tab" data-wkp="${i}" aria-selected="${i===cur}">${e_(p.tab||(""+(i+1)+"쪽"))}</button>`).join("")}</div>` : "";

let page=0;
function show(d,i){
  page=Math.max(0,Math.min(PAGES.length-1,i)); const p=PAGES[page];
  d.querySelector(".wk-tabsl").innerHTML=tabsHTML(page);
  d.querySelector(".wk-sub").textContent=p.sub||W.sub||"";
  const b=d.querySelector(".wk-body"); b.innerHTML=pageHTML(p); b.scrollTop=0;
  const nx=d.querySelector('[data-wk="next"]'); if(nx){ const last=page>=PAGES.length-1; nx.hidden=last; if(!last) nx.textContent=`다음: ${PAGES[page+1].tab||"다음 쪽"} ▶`; }
  const pg=d.querySelector(".wk-pg"); if(pg) pg.textContent=PAGES.length>1? `${page+1} / ${PAGES.length}` : "";
}
function open(i){
  if(document.getElementById("wkPop")) return;
  const d=document.createElement("div"); d.id="wkPop"; d.className="wk-pop"; d.setAttribute("role","dialog"); d.setAttribute("aria-modal","true"); d.setAttribute("aria-labelledby","wkTitle");
  const kk=typeof kkSVG==="function"? kkSVG("excited") : "";
  d.innerHTML=`<div class="wk-card">
    <div class="wk-head"><span class="wk-kk">${kk}</span><div><b id="wkTitle">${e_(W.title||"📌 이번 주 패치 한눈에")}</b><small class="wk-sub"></small></div><button class="wk-x" data-wk="close" aria-label="닫기">✕</button></div>
    <div class="wk-tabsl"></div>
    <div class="wk-body"></div>
    <div class="wk-foot"><span class="wk-pg small"></span><button class="btn2" data-wk="later">나중에 볼게요</button>${PAGES.length>1?`<button class="btn2" data-wk="next"></button>`:""}<button class="btn2 solid" data-wk="ok">확인했어요 👍</button></div>
  </div>`;
  d.addEventListener("click",ev=>{ if(ev.target===d) return close(false);
    const t=ev.target.closest("[data-wkp]"); if(t) return show(d,+t.dataset.wkp);
    const b=ev.target.closest("[data-wk]"); if(!b) return;
    if(b.dataset.wk==="next") return show(d,page+1);
    close(b.dataset.wk==="ok"); });
  document.addEventListener("keydown",onKey);
  document.body.appendChild(d); document.body.classList.add("wk-open"); show(d,i||0);
  setTimeout(()=>d.querySelector('[data-wk="ok"]')?.focus(),50);
}
function onKey(e){ const d=document.getElementById("wkPop"); if(!d) return;
  if(e.key==="Escape") close(false);
  if(e.key==="ArrowRight") show(d,page+1); if(e.key==="ArrowLeft") show(d,page-1); }
function close(ok){
  const d=document.getElementById("wkPop"); if(!d) return;
  if(ok){ try{ localStorage.setItem(KEY,W.id); }catch(e){} }
  d.remove(); document.body.classList.remove("wk-open"); document.removeEventListener("keydown",onKey);
}
// 공지 탭 맨 위 '이번 주 패치' 카드
let cpage=0;
function card(){
  const list=document.getElementById("noticeList"); if(!list) return;
  let c=document.getElementById("wkCard");
  if(!c){ c=document.createElement("article"); c.id="wkCard"; c.className="wk-ncard"; list.before(c);
    c.addEventListener("click",ev=>{ const t=ev.target.closest("[data-wkp]"); if(t){ cpage=+t.dataset.wkp; card(); return; } if(ev.target.closest("[data-wk=open]")) open(cpage); }); }
  const p=PAGES[cpage]||PAGES[0];
  c.innerHTML=`<div class="wk-ntop"><span class="nt-tag">📌 이번 주 패치</span><b>${e_(W.title||"")}</b><span class="nt-date">${e_(W.date||"")}</span><button class="btn2" data-wk="open">크게 보기</button></div>${tabsHTML(cpage)}${pageHTML(p)}`;
}
window.kkWeekly={open, reset:()=>{ try{ localStorage.removeItem(KEY); }catch(e){} }};
function bind(){ card(); if(!seen()) setTimeout(()=>open(0),600); }
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",bind); else bind();
})();
