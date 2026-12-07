(() => {
"use strict";
const game = document.body.dataset.arcadeGame;
const storageKey = "mmq.arcade.leaderboard.v1." + game;
const lang = () => document.documentElement.lang.startsWith("zh") ? "zh" : "en";
const copy = {
 en:{nickname:"Player nickname",placeholder:"e.g. Maths Star",privacy:"Use a nickname, not your full name.",title:"Challenge Hall of Fame",sub:"60-second challenges • Top 20 scores",rank:"Rank",player:"Player",score:"Score",detail:"Tables · speed · accuracy",empty:"Open spot — keep playing!",local:"Scores are saved on this browser only. Different tables and speeds are shown for reference.",unavailable:"Browser storage unavailable. Scores are kept for this visit only.",first:"Ranks 1–10",second:"Ranks 11–20",ready:"Get ready!",tip:"Your game starts when the countdown ends.",saved:"Challenge complete! You made the Top 20!",notSaved:"Challenge complete! This score is outside the Top 20.",practice:"Only completed 60-second challenges with at least one answer qualify.",speed:{slow:"Slow",medium:"Medium",fast:"Fast"}},
 zh:{nickname:"玩家昵称",placeholder:"例如：数学小明星",privacy:"请使用昵称，不要填写真实全名。",title:"挑战荣誉榜",sub:"60 秒挑战 · 前 20 名",rank:"名次",player:"玩家",score:"得分",detail:"乘法表 · 速度 · 正确率",empty:"虚位以待，继续加油！",local:"成绩仅保存在此浏览器。乘法表和速度仅供参考。",unavailable:"浏览器无法保存成绩，本次访问期间有效。",first:"第 1–10 名",second:"第 11–20 名",ready:"准备好！",tip:"倒计时结束后，游戏正式开始。",saved:"挑战完成！你进入前 20 名！",notSaved:"挑战完成！本次成绩未进入前 20 名。",practice:"完成 60 秒挑战且至少作答一次，才可进入排行榜。",speed:{slow:"慢",medium:"中",fast:"快"}}
};
const t=()=>copy[lang()];
let board=[], persistent=true, page=0, countdown=null, notice="", player="";
try {
 const parsed=JSON.parse(localStorage.getItem(storageKey)||"[]");
 if(Array.isArray(parsed)) board=parsed.filter(r=>r && typeof r.id==="string" && typeof r.name==="string" && Number.isFinite(r.score) && r.score>=0 && Number.isFinite(r.accuracy) && typeof r.tables==="string" && typeof r.speed==="string" && Number.isFinite(r.date)).slice(0,20);
} catch(e){persistent=false;}
const sort=(a,b)=>b.score-a.score||b.accuracy-a.accuracy||a.date-b.date||a.id.localeCompare(b.id);
board.sort(sort);
const $=id=>document.getElementById(id);
const nickname=$("arcadeNickname");
const nodes=()=>Array.from(document.querySelectorAll(".arcade-leaderboard"));
function elem(tag,cls,text){const n=document.createElement(tag); if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function render(){
 const l=t();
 if(nickname){$("arcadeNickLabel").textContent=l.nickname;nickname.placeholder=l.placeholder;$("arcadeNickHint").textContent=l.privacy;}
 for(const host of nodes()){
  host.replaceChildren();
  const header=elem("div","arcade-board-head");
  header.append(elem("span","arcade-trophy","🏆"));
  const title=elem("div","");title.append(elem("h2","",l.title),elem("p","",l.sub));header.append(title);
  host.append(header);
  const tabs=elem("div","arcade-board-tabs");
  [l.first,l.second].forEach((label,i)=>{
   const b=elem("button","arcade-page-btn",label);b.type="button";b.setAttribute("aria-pressed",String(page===i));b.addEventListener("click",()=>{page=i;render();});tabs.append(b);
  });host.append(tabs);
  const rows=elem("ol","arcade-ranks");rows.start=page*10+1;
  for(let i=page*10;i<page*10+10;i++){
   const record=board[i],row=elem("li","arcade-rank-row"+(i<3?" podium-"+i:"")+(record?"":" empty"));
   row.append(elem("span","arcade-rank",i===0?"🥇":i===1?"🥈":i===2?"🥉":String(i+1)));
   const person=elem("div","arcade-person");
   person.append(elem("strong","",record?record.name:l.empty));
   if(record) person.append(elem("small","",`${record.tables} · ${l.speed[record.speed]||record.speed} · ${record.accuracy.toFixed(1)}%`));
   row.append(person,elem("span","arcade-points",record?`${record.score} ★`:"—"));
   rows.append(row);
  }
  host.append(rows,elem("p","arcade-board-note",persistent?l.local:l.unavailable),elem("p","arcade-board-note",l.practice));
  if(host.dataset.location==="result" && notice)host.append(elem("p","arcade-board-notice",l[notice]));
 }
 if(countdown){$("arcadeCountdownTitle").textContent=l.ready;$("arcadeCountdownTip").textContent=l.tip;}
}
function capturePlayer(){player=(nickname.value.trim().slice(0,24)|| (lang()==="zh"?"小玩家":"Player"));notice="";page=0;}
function record({score,accuracy,tables,speed,seconds,attempts,mode}){
 if(mode!=="timed"||seconds!==60||attempts<1)return;
 const row={id:globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`,name:player,score,accuracy,tables,speed,date:Date.now()};
 board.push(row);board.sort(sort);board=board.slice(0,20);
 notice=board.some(x=>x.id===row.id)?"saved":"notSaved";
 try{localStorage.setItem(storageKey,JSON.stringify(board));}catch(e){persistent=false;}
 page=0;render();
}
function cancelCountdown(){
 if(countdown){clearTimeout(countdown.timer);countdown=null;}
 $("arcadeCountdown").hidden=true;
}
function startCountdown(onDone){
 if(countdown)return false;
 const overlay=$("arcadeCountdown"),number=$("arcadeCountdownNumber");
 overlay.hidden=false;
 $("arcadeCountdownTitle").textContent=t().ready;$("arcadeCountdownTip").textContent=t().tip;
 const end=performance.now()+5000;
 countdown={timer:null};
 let last=0;
 function step(){
  if(!countdown)return;
  const ms=end-performance.now(),n=Math.ceil(ms/1000);
  if(n<=0){cancelCountdown();onDone();return;}
  if(n!==last){last=n;number.textContent=String(n);number.classList.remove("arcade-count-pop");void number.offsetWidth;number.classList.add("arcade-count-pop");}
  countdown.timer=setTimeout(step,Math.min(100,Math.max(1,ms)));
 }
 step();return true;
}
window.MMQArcade={render,capturePlayer,record,startCountdown,cancelCountdown};
render();
})();
