/* ===================== 🌙 다크 모드 =====================
   자동(기기 설정 따라감) → 다크 → 라이트 순서로 바뀌어요. 이 기기에 저장돼요.
   깨비 미니(따로 띄운 창)에도 같이 적용돼요. */
(function(){
"use strict";
const KEY="dk-theme", ORDER=["auto","dark","light"];
const LABEL={auto:["🌓","자동"],dark:["🌙","다크"],light:["☀️","라이트"]};
const get=()=>{ try{ const v=localStorage.getItem(KEY); return ORDER.includes(v)?v:"auto"; }catch(e){ return "auto"; } };
const mq=window.matchMedia? matchMedia("(prefers-color-scheme: dark)") : null;
const isDark=m=>m==="dark" || (m==="auto" && !!(mq&&mq.matches));
function applyTo(doc,m){ if(!doc) return; const r=doc.documentElement; if(m==="auto") r.removeAttribute("data-theme"); else r.setAttribute("data-theme",m); r.style.colorScheme=isDark(m)?"dark":"light"; }
function apply(m){
  applyTo(document,m);
  try{ if(typeof pipWin!=="undefined" && pipWin && !pipWin.closed) applyTo(pipWin.document,m); }catch(e){}
  const meta=document.querySelector('meta[name="theme-color"]'); if(meta) meta.setAttribute("content", isDark(m)? "#16132a" : "#2b2350");
  document.querySelectorAll(".themebtn").forEach(b=>{ const [ic,tx]=LABEL[m]; b.innerHTML=`${ic}<span> ${tx}</span>`; b.title=`화면 테마: ${tx} (누르면 바뀌어요)`; b.setAttribute("aria-label",`화면 테마 ${tx}, 누르면 바뀌어요`); });
}
function cycle(){ const m=ORDER[(ORDER.indexOf(get())+1)%ORDER.length]; try{ localStorage.setItem(KEY,m); }catch(e){} apply(m);
  try{ if(typeof alToast==="function") alToast(`${LABEL[m][0]} 화면 테마: ${LABEL[m][1]}${m==="auto"?" (기기 설정 따라감)":""}`); }catch(e){} }
function bind(){
  const hb=document.querySelector(".headbtns");
  if(hb && !hb.querySelector(".themebtn")){ const b=document.createElement("button"); b.type="button"; b.className="btn2 themebtn"; b.id="themeBtn"; b.addEventListener("click",cycle); hb.prepend(b); }
  apply(get());
  if(mq){ const f=()=>apply(get()); mq.addEventListener? mq.addEventListener("change",f) : mq.addListener&&mq.addListener(f); }
  // 깨비 미니를 띄웠을 때도 같은 테마로
  let lastPip=null; setInterval(()=>{ try{ if(typeof pipWin!=="undefined" && pipWin && !pipWin.closed && pipWin!==lastPip){ lastPip=pipWin; applyTo(pipWin.document,get()); } }catch(e){} },800);
  window.addEventListener("storage",e=>{ if(e.key===KEY) apply(get()); });
}
window.kkTheme={get, set:m=>{ if(ORDER.includes(m)){ try{ localStorage.setItem(KEY,m); }catch(e){} apply(m); } }, cycle};
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",bind); else bind();
})();
