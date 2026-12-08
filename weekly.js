/* ===================== 📌 이번 주 패치 한눈에 (팝업) =====================
   config.js의 weekly(길드 파일은 window.__WEEKLY)를 앱을 열자마자 팝업으로 보여줘요.
   '확인했어요'를 누르면 같은 주 소식은 다시 안 떠요. 공지 탭 맨 위에도 같은 내용이 고정돼요. */
(function(){
"use strict";
const W=(window.APP_CONFIG&&APP_CONFIG.weekly)||window.__WEEKLY||null;
if(!W || !W.id || !Array.isArray(W.sections)) return;
const KEY="dk-weekly-seen";
const e_=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const rich=t=>e_(t).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>");          // **굵게**
const seen=()=>{ try{ return localStorage.getItem(KEY)===W.id; }catch(e){ return false; } };
// 항목 "이름|내용" → 왼쪽에 이름표, 오른쪽에 짧은 내용 (읽기 쉽게 한 줄에 하나씩)
const item=i=>{ const k=String(i).indexOf("|"); return k>0? `<li class="wk-kv"><span class="wk-k">${e_(i.slice(0,k))}</span><span class="wk-v">${rich(i.slice(k+1))}</span></li>` : `<li class="wk-kv wk-only"><span class="wk-v">${rich(i)}</span></li>`; };
const body=()=>W.sections.map(s=>`<section class="wk-sec${s.hot?" hot":""}"><h3>${e_(s.h)}</h3><ul>${(s.items||[]).map(item).join("")}</ul></section>`).join("");

function open(){
  if(document.getElementById("wkPop")) return;
  const d=document.createElement("div"); d.id="wkPop"; d.className="wk-pop"; d.setAttribute("role","dialog"); d.setAttribute("aria-modal","true"); d.setAttribute("aria-labelledby","wkTitle");
  const kk=typeof kkSVG==="function"? kkSVG("excited") : "";
  d.innerHTML=`<div class="wk-card">
    <div class="wk-head"><span class="wk-kk">${kk}</span><div><b id="wkTitle">${e_(W.title||"📌 이번 주 패치 한눈에")}</b>${W.sub?`<small>${e_(W.sub)}</small>`:""}</div><button class="wk-x" data-wk="close" aria-label="닫기">✕</button></div>
    <div class="wk-body">${body()}</div>
    <div class="wk-foot"><button class="btn2" data-wk="later">나중에 볼게요</button><button class="btn2 solid" data-wk="ok">확인했어요 👍</button></div>
  </div>`;
  d.addEventListener("click",ev=>{ const b=ev.target.closest("[data-wk]"); if(ev.target===d) return close(false); if(!b) return;
    close(b.dataset.wk==="ok"); });
  document.addEventListener("keydown",onKey);
  document.body.appendChild(d); document.body.classList.add("wk-open");
  setTimeout(()=>d.querySelector('[data-wk="ok"]')?.focus(),50);
}
function onKey(e){ if(e.key==="Escape") close(false); }
function close(ok){
  const d=document.getElementById("wkPop"); if(!d) return;
  if(ok){ try{ localStorage.setItem(KEY,W.id); }catch(e){} }
  d.remove(); document.body.classList.remove("wk-open"); document.removeEventListener("keydown",onKey);
}
// 공지 탭 맨 위 '이번 주 패치' 카드
function card(){
  const list=document.getElementById("noticeList"); if(!list) return;
  let c=document.getElementById("wkCard");
  if(!c){ c=document.createElement("article"); c.id="wkCard"; c.className="wk-ncard"; list.before(c);
    c.addEventListener("click",ev=>{ if(ev.target.closest("[data-wk=open]")) open(); }); }
  c.innerHTML=`<div class="wk-ntop"><span class="nt-tag">📌 이번 주 패치</span><b>${e_(W.title||"")}</b><span class="nt-date">${e_(W.date||"")}</span><button class="btn2" data-wk="open">크게 보기</button></div>${body()}`;
}
window.kkWeekly={open, reset:()=>{ try{ localStorage.removeItem(KEY); }catch(e){} }};
function bind(){ card(); if(!seen()) setTimeout(open,600); }
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",bind); else bind();
})();
