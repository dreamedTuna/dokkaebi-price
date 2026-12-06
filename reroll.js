/* ===================== ⚔️ 깨비 무기 옵션 재조율 시뮬레이션 =====================
   ⚔️ 재조율 탭, 깨비 미니 🎲 재조율에서 같은 기록으로 돌아가요.
   확률표: 전설 무기·방어구·장신구 4줄 (게임 내 옵션 확률표 그대로). 줄마다 옵션·단계가 따로 정해져요(같은 옵션이 또 나올 수 있음). */
(function(){
"use strict";
const RK="dk-reroll-v1", HIST_MAX=100, COST=1000;
// 단계 확률 — 게임 표(22.3%, 17.4% …)는 매 단계 0.78배씩 줄어드는 값을 반올림한 것이라, 그 식으로 계산해요.
//  (이렇게 해야 게임 화면의 '상위 36.1%' 같은 값과 똑같이 나와요)
const R_=0.78, STAGE_P=Array.from({length:17},(_,k)=>Math.pow(R_,k)*(1-R_)/(1-Math.pow(R_,17))*100);
const PCT17=[3.00,3.19,3.38,3.56,3.75,3.94,4.12,4.31,4.50,4.69,4.88,5.06,5.25,5.44,5.62,5.81,6.00];
const PCT_AU=[1.00,1.06,1.12,1.19,1.25,1.31,1.38,1.44,1.50,1.56,1.62,1.69,1.75,1.81,1.88,1.94,2.00];
const PCT_DR=[0.50,0.53,0.56,0.59,0.62,0.66,0.69,0.72,0.75,0.78,0.81,0.84,0.88,0.91,0.94,0.97,1.00];
// 종류별: 부위, 옵션 [이름, 줄당 확률(%), 단계별 수치, 퍼센트 옵션?], 확률표에 보이는 단계 확률(게임 표 그대로)
const TYPES={
  weapon:{name:"무기", parts:[["sword","🗡️","검"],["blade","🔪","도"],["staff","🪄","지팡이"],["fan","🪭","부채"],["bow","🏹","활"]],
    show:[22.3,17.4,13.6,10.6,8.3,6.5,5,3.9,3.1,2.4,1.9,1.5,1.1,0.88,0.69,0.54,0.42],
    opts:[
      ["공격력",18,[800,850,900,950,1000,1050,1100,1150,1200,1250,1300,1350,1400,1450,1500,1550,1600]],
      ["공격 정확도",18,[48,51,54,57,60,63,66,69,72,75,78,81,84,87,90,93,96]],
      ["치명타 적중",18,[56,60,63,66,70,74,77,80,84,88,91,94,98,102,105,108,112]],
      ["PvP 공격력",17,[900,956,1012,1069,1125,1181,1238,1294,1350,1406,1462,1519,1575,1631,1688,1744,1800]],
      ["PvP 공격 정확도",17,[54,57,61,64,68,71,74,78,81,84,88,91,94,98,101,105,108]],
      ...["제압","주술","저격","척살","헌신","기만","파멸","연타","강인","강타","절명","기동"].map(n=>[n+" 피해 증가",1,PCT17,true])]},
  armor:{name:"방어구", parts:[["helm","🪖","투구"],["armor","🥋","갑옷"],["glove","🧤","장갑"],["greave","🦵","각반"],["boots","👢","신발"],["belt","🎗️","허리띠"]],
    show:[22.3,17.4,13.6,10.6,8.3,6.5,5,3.9,3.1,2.4,1.9,1.4,1.1,0.88,0.69,0.54,0.42],
    opts:[
      ["방어력",13.8,[160,170,180,190,200,210,220,230,240,250,260,270,280,290,300,310,320]],
      ["체력",13.8,[800,850,900,950,1000,1050,1100,1150,1200,1250,1300,1350,1400,1450,1500,1550,1600]],
      ["도술 막기",13.8,[48,51,54,57,60,63,66,69,72,75,78,81,84,87,90,93,96]],
      ["치명타 저항",13.8,[24,26,27,28,30,32,33,34,36,38,39,40,42,44,45,46,48]],
      ["체력 자연 회복",13.8,[36,38,40,43,45,47,50,52,54,56,58,61,63,65,68,70,72]],
      ["PvP 방어력",12.6,[180,191,202,214,225,236,248,259,270,281,292,304,315,326,338,349,360]],
      ["PvP 도술 막기",12.6,[54,57,61,64,68,71,74,78,81,84,88,91,94,98,101,105,108]],
      ["보스 피해 감소",2,PCT_DR,true],["일반 요귀 피해 감소",2,PCT_DR,true],["PvP 피해 감소",2,PCT_DR,true]]},
  acc:{name:"장신구", parts:[["neck","📿","목걸이"],["ear","🎐","귀걸이"],["ring","💍","반지"],["brace","🔗","팔찌"]],
    show:[22.3,17.4,13.6,10.6,8.3,6.5,5,3.9,3.1,2.4,1.9,1.5,1.1,0.88,0.69,0.54,0.42],
    opts:[
      ["공격력",19,[180,191,202,214,225,236,248,259,270,281,292,304,315,326,338,349,360]],
      ["치명타 적중",19,[60,64,68,71,75,79,82,86,90,94,98,101,105,109,112,116,120]],
      ["공격 정확도",19,[40,42,45,48,50,52,55,58,60,62,65,68,70,72,75,78,80]],
      ["PvP 공격력",19,[202,215,228,240,253,266,278,291,304,316,329,342,354,367,380,392,405]],
      ["PvP 공격 정확도",18,[45,48,51,53,56,59,62,65,68,70,73,76,79,82,84,87,90]],
      ["보스 피해 증가",2,PCT_AU,true],["일반 요귀 피해 증가",2,PCT_AU,true],["PvP 피해 증가",2,PCT_AU,true]]}
};
const KINDS=["weapon","armor","acc"];
const LINES=4;
const TIERS=[[1,5,"t1","1~5단계"],[6,9,"t2","6~9단계"],[10,13,"t3","10~13단계"],[14,17,"t4","14~17단계"]];
const tierOf=s=>TIERS.findIndex(t=>s>=t[0]&&s<=t[1]);
const sp=s=>STAGE_P[s-1]/100;
const topP=s=>STAGE_P.slice(s-1).reduce((a,b)=>a+b,0)/100;
let K="weapon";                                   // 지금 보고 있는 종류
const T=()=>TYPES[K], OPTS_OF=k=>TYPES[k].opts;
const owOf=(k,i)=>{ const o=TYPES[k].opts; return o[i][1]/o.reduce((a,x)=>a+x[1],0); };   // 옵션 확률(줄당, 합 1로 맞춤)
const fmtN=n=>Math.round(n).toLocaleString();
const fmtP=p=>{ p*=100; if(!isFinite(p)) return "–"; const d=p>=10?1:p>=1?1:p>=0.1?2:p>=0.01?3:4; return (+p.toFixed(d)).toLocaleString(undefined,{maximumFractionDigits:d})+"%"; };
const valStrK=(k,i,s)=>{ const o=TYPES[k].opts[i], v=o[2][s-1]; return o[3]? "+"+v.toFixed(2)+"%" : "+"+v.toLocaleString(); };
const valStr=(i,s)=>valStrK(K,i,s), ow=i=>owOf(K,i);
const optName=(k,i)=>TYPES[k].opts[i][0];
const e_=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const $$=id=>document.getElementById(id) || (typeof pipWin!=="undefined" && pipWin && !pipWin.closed ? pipWin.document.getElementById(id) : null);

let S={kind:"weapon", parts:{weapon:"sword",armor:"armor",acc:"neck"}, cur:null, curK:"weapon", hist:[], n:0, tiers:[0,0,0,0], tool:"", myBy:{}, goalBy:{}};
try{ const r=JSON.parse(localStorage.getItem(RK)||"null"); if(r&&typeof r==="object"){ S={...S,...r, hist:Array.isArray(r.hist)?r.hist.slice(0,HIST_MAX):[], tiers:Array.isArray(r.tiers)&&r.tiers.length===4?r.tiers:[0,0,0,0]};
  if(r.part && !r.parts) S.parts={weapon:r.part, armor:"armor"};          // 4.6.0 기록 이어받기
  if(r.my && !r.myBy) S.myBy={weapon:r.my}; if(r.goal && !r.goalBy) S.goalBy={weapon:r.goal}; } }catch(e){}
if(!TYPES[S.kind]) S.kind="weapon"; if(!TYPES[S.curK]) S.curK="weapon"; S.parts={weapon:"sword",armor:"armor",acc:"neck",...(S.parts||{})}; S.myBy=S.myBy||{}; S.goalBy=S.goalBy||{};
K=S.kind;
const save=()=>{ try{ const o={...S}; delete o.part; delete o.my; delete o.goal; localStorage.setItem(RK,JSON.stringify(o)); }catch(e){} };
const okLinesK=(k,L)=>Array.isArray(L)&&L.length===LINES&&L.every(x=>Array.isArray(x)&&TYPES[k].opts[x[0]]&&x[1]>=1&&x[1]<=17);
if(S.cur && !okLinesK(S.curK,S.cur)) S.cur=null;
S.hist=S.hist.filter(h=>h&&(h.k=TYPES[h.k]?h.k:"weapon") && okLinesK(h.k,h.l));
const partOf=(k,id)=>TYPES[k].parts.find(p=>p[0]===id)||TYPES[k].parts[0];
const partName=(k)=>partOf(k||K,S.parts[k||K])[2], partIc=(k)=>partOf(k||K,S.parts[k||K])[1];
/* ---------- 뽑기 ---------- */
const rnd=()=>{ if(window.crypto&&crypto.getRandomValues){ const a=new Uint32Array(1); crypto.getRandomValues(a); return a[0]/4294967296; } return Math.random(); };
const OCUM={}, SCUM=[]; KINDS.forEach(k=>{ let a=0; OCUM[k]=TYPES[k].opts.map((o,i)=>(a+=owOf(k,i))); }); { let a=0; STAGE_P.forEach((x,i)=>{ a+=sp(i+1); SCUM.push(a); }); }
const pick=cum=>{ const r=rnd(); for(let i=0;i<cum.length;i++) if(r<cum[i]) return i; return cum.length-1; };
const rollLine=k=>[pick(OCUM[k||K]), pick(SCUM)+1];
const rollItem=k=>Array.from({length:LINES},()=>rollLine(k));
function draw(times){
  times=Math.max(1,Math.min(100,times||1)); let last=null;
  for(let k=0;k<times;k++){ const L=rollItem(K); S.n++; L.forEach(([,s])=>S.tiers[tierOf(s)]++); S.hist.unshift({no:S.n,t:Date.now(),k:K,p:S.parts[K],l:L}); last=L; }
  S.hist=S.hist.slice(0,HIST_MAX); S.cur=last; S.curK=K; save(); renderAll(true);
  const best=Math.max(...last.map(x=>x[1])); try{ if(best>=14 && typeof alBeep==="function") alBeep(2); }catch(e){}
}

/* ---------- 계산 ---------- */
// 4줄 단계 합의 분포 (옵션 종류와 무관)
const SUM_DIST=(()=>{ let d=[1]; for(let k=0;k<LINES;k++){ const n=new Array(d.length+17).fill(0); d.forEach((p,i)=>{ if(p) for(let s=1;s<=17;s++) n[i+s]+=p*sp(s); }); d=n; } return d; })();
const sumTop=t=>SUM_DIST.reduce((a,p,i)=>a+(i>=t?p:0),0);
const maxTop=m=>1-Math.pow(1-topP(m),LINES);   // 가장 좋은 줄이 m단계 이상일 확률
// 목표: [{o:옵션번호 또는 -1(아무거나), s:최소 단계}] 를 서로 다른 줄로 모두 채울 확률 (한 번 뽑을 때)
function goalProb(goals){
  const G=goals.length; if(!G) return 0; if(G>LINES) return 0;
  const dist=new Array(1<<G).fill(0);
  T().opts.forEach((o,i)=>{ for(let s=1;s<=17;s++){ let m=0; goals.forEach((g,j)=>{ if((g.o<0||g.o===i) && s>=g.s) m|=1<<j; }); dist[m]+=ow(i)*sp(s); } });
  const masks=dist.map((p,m)=>[m,p]).filter(x=>x[1]>0);
  const can=(ls)=>{ const full=(1<<G)-1; const go=(j,used)=>{ if(j===G) return true; for(let k=0;k<ls.length;k++) if(!(used>>k&1) && (ls[k]>>j&1) && go(j+1,used|1<<k)) return true; return false; }; return go(0,0); };
  let P=0; const rec=(k,ls,p)=>{ if(k===LINES){ if(can(ls)) P+=p; return; } for(const [m,q] of masks) rec(k+1,[...ls,m],p*q); };
  rec(0,[],1); return P;
}
const triesFor=(p,q)=>p>=1?1:p<=0?Infinity:Math.ceil(Math.log(1-q)/Math.log(1-p));

/* ---------- 화면 조각 ---------- */
const optSel=(cls,sel,any)=>`<select class="${cls}">${any?`<option value="-1"${sel===-1?" selected":""}>아무 옵션</option>`:""}${T().opts.map((o,i)=>`<option value="${i}"${i===sel?" selected":""}>${o[0]}</option>`).join("")}</select>`;
const stageSel=(cls,sel,oi)=>`<select class="${cls}">${STAGE_P.map((_,k)=>`<option value="${k+1}"${k+1===sel?" selected":""}>${k+1}단계${oi!=null&&oi>=0?" · "+valStr(oi,k+1):""}</option>`).join("")}</select>`;
function lineHTML([i,s],mini,k){ k=k||K;
  const t=TIERS[tierOf(s)][2];
  return `<div class="rr-line ${t}"><span class="rr-st">${s}단계</span><span class="rr-nm"><b>${optName(k,i)}</b>${mini?"":`<small>확률 ${fmtP(owOf(k,i)*sp(s))}</small>`}</span><span class="rr-v"><b>${valStrK(k,i,s)}</b><small>상위 ${fmtP(topP(s))}</small></span></div>`;
}
function resultHTML(mini){
  const L=S.cur, k=S.cur?S.curK:K;
  const head=`<div class="rr-rhead"><span class="rr-ic">${partIc(k)}</span><div><b class="rr-title">전설 ${partName(k)}</b><small>옵션 ${LINES}줄</small></div></div>`;
  if(!L) return `<div class="rr-result">${head}<div class="rr-empty">${typeof kkSay==="function"?kkSay("happy","뽑기를 눌러 봐! 옵션 4줄이 새로 정해져요"):"뽑기를 눌러 보세요"}</div></div>`;
  const sum=L.reduce((a,x)=>a+x[1],0);
  return `<div class="rr-result">${head}<div class="rr-lines">${L.map(x=>lineHTML(x,mini,k)).join("")}</div><div class="small rr-sum">단계 합 <b>${sum}</b> · 상위 <b>${fmtP(sumTop(sum))}</b></div></div>`;
}
const tierHTML=()=>`<div class="rr-tiers">${TIERS.map((t,k)=>`<span class="rr-tier ${t[2]}">${t[3]} <b>${S.tiers[k]}</b></span>`).join("")}</div>`;
const statHTML=()=>`<div class="rr-stat"><span>뽑기 <b>${S.n.toLocaleString()}</b>회 · 금전 <b>${(S.n*COST).toLocaleString()}</b></span><button class="rr-link" data-rr="reset">기록 지우기</button></div>`;
function histHTML(){
  if(!S.hist.length) return `<div class="small rr-hint">아직 뽑은 기록이 없어요</div>`;
  return S.hist.slice(0,40).map((h,n)=>{ const pn=partOf(h.k,h.p)[2];
    return `<div class="rr-h${n===0?" now":""}"><span class="rr-hno">${h.no}</span><b class="rr-hname">전설 ${pn}</b><ul>${h.l.map(([i,s])=>`<li class="${TIERS[tierOf(s)][2]}"><i></i>${optName(h.k,i)} ${valStrK(h.k,i,s)} <small>${s}단계</small></li>`).join("")}</ul></div>`; }).join("");
}

/* 내 옵션 평가 */
function myHTML(){
  let L=S.myBy[K]; if(!okLinesK(K,L)) L=S.myBy[K]=((S.cur&&S.curK===K)?S.cur:[[0,1],[1,1],[2,1],[3,1]]).map(x=>x.slice());
  const sum=L.reduce((a,x)=>a+x[1],0), mx=Math.max(...L.map(x=>x[1])), st=sumTop(sum);
  const grade= st<=0.01?["🏆 대박!","t4"] : st<=0.1?["✨ 아주 좋아요","t3"] : st<=0.3?["👍 좋아요","t2"] : st<=0.6?["🙂 보통","t1"] : ["😢 아쉬워요","t1"];
  return `<div class="rr-tool-h"><b>내 옵션 평가</b><button class="btn2" data-rr="mycur"${S.cur&&S.curK===K?"":" disabled"}>지금 뽑은 옵션 불러오기</button></div>
    <p class="small">게임에서 내 ${T().name} 옵션 4줄을 골라 넣으면, 줄마다 얼마나 좋은지와 장비 전체가 상위 몇 %인지 알려줘요.</p>
    <div class="rr-my">${L.map(([i,s],k)=>`<div class="rr-myrow" data-k="${k}"><span class="rr-myno">${k+1}</span>${optSel("rr-myo",i)}${stageSel("rr-mys",s,i)}<span class="rr-myout"><small>나올 확률</small><b>${fmtP(ow(i)*sp(s))}</b></span><span class="rr-myout"><small>이 옵션 중 상위</small><b>${fmtP(topP(s))}</b></span></div>`).join("")}</div>
    <div class="rr-verdict ${grade[1]}"><b>${grade[0]}</b><span>단계 합 <b>${sum}</b> → 전체 장비 중 상위 <b>${fmtP(st)}</b></span><span>가장 좋은 줄 ${mx}단계 → 이 정도 줄이 하나라도 붙을 확률 <b>${fmtP(maxTop(mx))}</b></span></div>
    <p class="small rr-note">단계 합은 옵션 종류와 상관없이 4줄 단계를 더한 값이에요. 원하는 옵션까지 따지려면 <b>목표 옵션 확률</b>을 써 보세요.</p>`;
}
/* 목표 옵션 확률 */
function goalHTML(){
  let G=S.goalBy[K]; if(!Array.isArray(G) || !G.length) G=[{o:0,s:10}];
  G=S.goalBy[K]=G.slice(0,LINES).map(g=>({o:(g.o>=-1&&g.o<T().opts.length)?+g.o:0, s:Math.min(17,Math.max(1,+g.s||1))}));
  const p=goalProb(G), avg=p>0?1/p:Infinity, n50=triesFor(p,0.5), n90=triesFor(p,0.9);
  const f=x=>isFinite(x)?Math.ceil(x).toLocaleString():"–";
  return `<div class="rr-tool-h"><b>목표 옵션 확률</b><span class="small">원하는 옵션이 한 번에 붙을 확률 (줄마다 하나씩)</span></div>
    <div class="rr-goals">${G.map((g,k)=>`<div class="rr-grow" data-k="${k}"><span class="rr-myno">${k+1}</span>${optSel("rr-gopt",g.o,true)}${stageSel("rr-gs",g.s,g.o)}<span class="small">이상</span>${G.length>1?`<button class="btn2 rr-gx" data-rr="gdel" title="빼기">✕</button>`:""}</div>`).join("")}
      ${G.length<LINES?`<button class="btn2" data-rr="gadd">＋ 조건 추가</button>`:""}</div>
    <div class="rr-gout">
      <div><small>한 번에 나올 확률</small><b>${fmtP(p)}</b></div>
      <div><small>평균</small><b>${isFinite(avg)?(avg<100?(+avg.toFixed(1)).toLocaleString():Math.round(avg).toLocaleString()):"–"}번</b><small>금전 ${isFinite(avg)?fmtN(avg*COST):"–"}</small></div>
      <div><small>50% 확률로 띄우려면</small><b>${f(n50)}번</b><small>금전 ${isFinite(n50)?fmtN(n50*COST):"–"}</small></div>
      <div><small>90% 확률로 띄우려면</small><b>${f(n90)}번</b><small>금전 ${isFinite(n90)?fmtN(n90*COST):"–"}</small></div>
    </div>
    <div class="rr-gsim"><button class="btn2 solid" data-rr="gsim"${p>0?"":" disabled"}>🎲 될 때까지 돌려보기</button><span class="small" id="rrGsimOut">운을 시험해 봐요 (기록엔 안 남아요)</span></div>`;
}
/* 옵션 확률표 */
function tableHTML(){
  const cell=(k,txt)=>`<span class="rr-cell ${TIERS[tierOf(k)][2]}"><small>${k}단계</small><b>${txt}</b></span>`;
  return `<div class="rr-tool-h"><b>옵션 확률표</b><span class="small">전설 ${partName()} · ${LINES}줄</span></div>
    <div class="rr-tb"><div class="rr-tbh"><b>단계 확률</b><span class="small">능력치가 정해진 뒤</span></div><div class="rr-grid">${T().show.map((p,k)=>cell(k+1,p+"%")).join("")}</div></div>
    ${T().opts.map((o,i)=>`<div class="rr-tb"><div class="rr-tbh"><b>${o[0]}</b><span class="small">줄당 <b>${o[1]}%</b> · 장비에 <b>${fmtP(1-Math.pow(1-ow(i),LINES))}</b></span></div><div class="rr-grid">${o[2].map((v,k)=>cell(k+1,o[3]?v.toFixed(2)+"%":v.toLocaleString())).join("")}</div></div>`).join("")}`;
}

/* ---------- 큰 화면 ---------- */
function setKind(k){ if(!TYPES[k]) return; K=S.kind=k; save(); renderAll(); }
function ensureFull(){
  let box=$$("rrBox"); if(!box) return null;
  if(!box.dataset.ready){ box.dataset.ready="1";
    box.innerHTML=`<div class="rr-wrap">
      <div class="rr-left">
        <div class="rr-row"><span class="rr-lab">종류</span><span class="seg rr-seg" id="rrKinds"></span></div>
        <div class="rr-row"><span class="rr-lab">부위</span><span class="rr-parts" id="rrParts"></span></div>
        <div class="rr-row"><span class="rr-lab">등급</span><span class="seg rr-seg"><button disabled title="희귀 확률표를 주시면 추가할게요">희귀 <small>2줄</small></button><button disabled title="영웅 확률표를 주시면 추가할게요">영웅 <small>3줄</small></button><button class="rr-leg" aria-pressed="true">전설 <small>4줄</small></button></span></div>
        <p class="small rr-costnote" id="rrCost"></p>
        <div class="rr-gobtns"><button class="rr-go" data-rr="draw">뽑기</button><button class="btn2 rr-go10" data-rr="draw10">10번 뽑기</button></div>
        <div id="rrStat"></div><div id="rrTiers"></div>
        <div class="rr-tools"><button class="btn2" data-rrt="my">내 옵션 평가</button><button class="btn2" data-rrt="goal">목표 옵션 확률</button><button class="btn2 rr-wide" data-rrt="table">옵션 확률표</button></div>
      </div>
      <div class="rr-right"><div id="rrResult"></div><div class="rr-histh">뽑기 기록</div><div class="rr-hist" id="rrHist"></div></div>
    </div>
    <div class="rr-tool" id="rrTool" hidden></div>`;
    box.addEventListener("click",onClick); box.addEventListener("change",onChange);
  }
  return box;
}
function renderFull(flash){
  const box=ensureFull(); if(!box) return;
  $$("rrKinds").innerHTML=KINDS.map(k=>`<button data-rrk="${k}" aria-pressed="${K===k}">${TYPES[k].name}</button>`).join("");
  $$("rrParts").innerHTML=T().parts.map(p=>`<button class="rr-part" data-rrp="${p[0]}" aria-pressed="${S.parts[K]===p[0]}"><span>${p[1]}</span>${p[2]}</button>`).join("");
  $$("rrCost").textContent=`전설 ${T().name} 재조율권 1장 ${COST.toLocaleString()} 금전 · 잡화 금전 상점 · 금옥`;
  $$("rrResult").innerHTML=resultHTML(false); $$("rrStat").innerHTML=statHTML(); $$("rrTiers").innerHTML=tierHTML(); $$("rrHist").innerHTML=histHTML();
  if(flash){ const r=$$("rrResult").querySelector(".rr-result"); r&&r.classList.add("flash"); }
  box.querySelectorAll("[data-rrt]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.rrt===S.tool));
  renderTool();
}
function renderTool(){
  const t=$$("rrTool"); if(!t) return; t.hidden=!S.tool;
  t.innerHTML= S.tool==="my"? myHTML() : S.tool==="goal"? goalHTML() : S.tool==="table"? tableHTML() : "";
}

/* ---------- 미니 ---------- */
function renderMini(flash){
  const box=$$("rmBox"); if(!box) return;
  if(!box.dataset.ready){ box.dataset.ready="1"; box.addEventListener("click",onClick); box.addEventListener("change",onChange); }
  const opts=KINDS.map(k=>`<optgroup label="${TYPES[k].name}">${TYPES[k].parts.map(p=>`<option value="${k}:${p[0]}"${K===k&&S.parts[k]===p[0]?" selected":""}>${p[1]} 전설 ${p[2]}</option>`).join("")}</optgroup>`).join("");
  box.innerHTML=`<div class="rm-top"><select class="rr-psel" aria-label="종류·부위">${opts}</select><button class="rr-go rm-go" data-rr="draw">뽑기</button><button class="btn2" data-rr="draw10">10번</button></div>
    ${resultHTML(true)}${statHTML()}${tierHTML()}`;
  if(flash){ const r=box.querySelector(".rr-result"); r&&r.classList.add("flash"); }
}
function renderAll(flash){ renderFull(flash); renderMini(flash); }

/* ---------- 이벤트 ---------- */
let resetArm=0;
const G_=()=>S.goalBy[K]||(S.goalBy[K]=[{o:0,s:10}]);
function onClick(ev){
  const b=ev.target.closest("button"); if(!b || b.disabled) return;
  if(b.dataset.rrk){ setKind(b.dataset.rrk); return; }
  if(b.dataset.rrp){ S.parts[K]=b.dataset.rrp; save(); renderAll(); return; }
  if(b.dataset.rrt){ S.tool= S.tool===b.dataset.rrt? "" : b.dataset.rrt; save(); renderFull(); if(S.tool) $$("rrTool")?.scrollIntoView({behavior:"smooth",block:"nearest"}); return; }
  const a=b.dataset.rr; if(!a) return;
  if(a==="draw") draw(1);
  if(a==="draw10") draw(10);
  if(a==="reset"){ if(Date.now()-resetArm>2500){ resetArm=Date.now(); b.textContent="한 번 더 누르면 지워져요"; setTimeout(()=>{ if(b.isConnected) b.textContent="기록 지우기"; },2500); return; }
    resetArm=0; S.hist=[]; S.n=0; S.tiers=[0,0,0,0]; S.cur=null; save(); renderAll(); }
  if(a==="mycur" && S.cur && S.curK===K){ S.myBy[K]=S.cur.map(x=>x.slice()); save(); renderTool(); }
  if(a==="gadd" && G_().length<LINES){ G_().push({o:-1,s:6}); save(); renderTool(); }
  if(a==="gdel"){ const k=+b.closest("[data-k]").dataset.k; G_().splice(k,1); save(); renderTool(); }
  if(a==="gsim"){ const out=$$("rrGsimOut"), goal=G_(); const p=goalProb(goal); if(!(p>0)) return;
    const hit=L=>{ const G=goal.length; const ok=(j,used)=>{ if(j===G) return true; for(let k=0;k<LINES;k++) if(!(used>>k&1)){ const [i,s]=L[k], g=goal[j]; if((g.o<0||g.o===i)&&s>=g.s && ok(j+1,used|1<<k)) return true; } return false; }; return ok(0,0); };
    let n=0, L=null; const CAP=2000000; do{ L=rollItem(K); n++; }while(!hit(L) && n<CAP);
    if(out) out.innerHTML= n>=CAP&&!hit(L)? `${CAP.toLocaleString()}번 돌려도 안 나왔어요 😵` : `<b>${n.toLocaleString()}번</b> 만에 떴어요! 금전 <b>${fmtN(n*COST)}</b> · 평균(${Math.ceil(1/p).toLocaleString()}번)보다 ${n<=1/p?"운이 좋았어요 🍀":"운이 없었어요 😢"}<span class="rr-gl">${L.map(x=>lineHTML(x,true)).join("")}</span>`;
  }
}
function onChange(ev){
  const el=ev.target;
  if(el.classList.contains("rr-psel")){ const [k,pt]=el.value.split(":"); if(TYPES[k]){ S.parts[k]=pt; K=S.kind=k; save(); renderAll(); } return; }
  const row=el.closest("[data-k]"); if(!row) return; const k=+row.dataset.k;
  const my=S.myBy[K], G=G_();
  if(el.classList.contains("rr-myo")){ my[k][0]=+el.value; }
  if(el.classList.contains("rr-mys")){ my[k][1]=+el.value; }
  if(el.classList.contains("rr-gopt")){ G[k].o=+el.value; }
  if(el.classList.contains("rr-gs")){ G[k].s=+el.value; }
  save(); renderTool();
}

/* ---------- ⚔️ 재조율 탭 ---------- */
function bind(){
  renderAll();
  try{ localStorage.removeItem("dk-game-mode"); }catch(e){}   // 4.6.x에서 게임 탭 안에 있던 때의 설정 정리
  document.addEventListener("click",e=>{ const t=e.target.closest&&e.target.closest('[data-tab="sim"],[data-mm="reroll"]'); if(t) setTimeout(()=>{ t.dataset.tab? renderFull() : renderMini(); },0); },true);
}
window.rerollSim={draw, goalProb, sumTop, maxTop, TYPES, STAGE_P, setKind, topP, state:()=>S};
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",bind); else bind();
})();
