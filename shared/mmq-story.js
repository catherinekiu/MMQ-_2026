/* Mission introduction: visual presentation only; no change to mathematical task. */
(() => {
  "use strict";
  const panel=document.getElementById("practicePanel"), tab=document.getElementById("practiceTab");
  if(!panel||!tab)return;
  const chair=!!document.getElementById("missionBannerImage");
  const isZh=()=>document.documentElement.lang.startsWith("zh");
  const dialog=document.createElement("dialog");
  dialog.className="mmq-story-dialog";
  dialog.setAttribute("aria-labelledby","mmqStoryTitle");
  dialog.innerHTML='<div class="mmq-story-frame"><div class="mmq-story-kicker"></div><img class="mmq-story-art" alt=""><h2 id="mmqStoryTitle"></h2><p class="mmq-story-description"></p><button type="button" class="mmq-story-go"></button><div class="mmq-story-track" aria-hidden="true"><span></span></div></div>';
  document.body.append(dialog);
  const go=dialog.querySelector("button"), art=dialog.querySelector("img");
  const replay=document.createElement("button"); replay.type="button"; replay.className="mmq-story-replay"; 
  const bar=panel.querySelector(chair?".comic-mission-exact":".mission-board");
  bar.append(replay);
  let timer=0,seen=false,prior=null;
  function labels(){
    const zh=isZh();
    replay.textContent=zh?"📖 故事":"📖 Story";
    dialog.querySelector(".mmq-story-kicker").textContent=zh?"你的任务":"YOUR MISSION";
    dialog.querySelector("h2").textContent=document.getElementById("missionTitle").textContent;
    dialog.querySelector("p").textContent=chair?(zh?"在同学到来前，完成 10 个正确的椅子排列。拖动或点击格子排列椅子，再数一数总数。":"Before the pupils arrive, complete 10 correct chair arrangements. Drag or tap the squares, then count the chairs."):panel.querySelector('[data-i18n="missionHelp"]').textContent;
    go.textContent=chair?(zh?"开始排列椅子 ▶":"Arrange chairs ▶"):(zh?"开始建造城市 ▶":"Build the city ▶");
    art.src=chair?document.getElementById("missionBannerImage").getAttribute("src"):"assets/array_city_background.png";
    art.alt="";
  }
  function close(){
    clearTimeout(timer);
    if(dialog.open)dialog.close();
  }
  function open(auto){
    if(dialog.open||panel.classList.contains("hidden"))return;
    labels(); prior=document.activeElement; dialog.classList.toggle("auto",auto);
    dialog.showModal(); go.focus({preventScroll:true});
    // First presentation: automatic transition after seven seconds.
    // Replay stays open until the pupil chooses to continue.
    if(auto)timer=setTimeout(close,7000);
  }
  dialog.addEventListener("close",()=>{clearTimeout(timer); if(prior&&prior.isConnected)prior.focus({preventScroll:true});});
  dialog.addEventListener("cancel",()=>clearTimeout(timer));
  go.addEventListener("click",close);
  replay.addEventListener("click",()=>open(false));
  tab.addEventListener("click",()=>{if(!seen){seen=true;open(true);}});
  document.getElementById("langEn").addEventListener("click",labels);
  document.getElementById("langZh").addEventListener("click",labels);
  document.getElementById("restartMissionBtn")?.addEventListener("click",()=>{if(!dialog.open)open(true);});
  labels();
  if(!panel.classList.contains("hidden")){seen=true;open(true);}
})();