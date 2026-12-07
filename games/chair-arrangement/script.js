(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const M = window.MMQMath || {
    clamp: (n,min,max) => Math.min(max,Math.max(min,n)),
    randInt: (min,max) => Math.floor(Math.random()*(max-min+1))+min
  };
  const safeGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const safeSet = (k,v) => { try { localStorage.setItem(k,v); } catch (_) {} };

  const p = new URLSearchParams(location.search);
  let lang = ((p.get("lang") || safeGet("mmq_lang") || "en").toLowerCase().startsWith("zh")) ? "zh" : "en";

  const T = {
    en: {
      home:"MMQ! Home", stage:"Cognitive Support", title:"Chair Arrangement", subtitle:"Build multiplication arrays in a classroom.",
      stars:"Stars", streak:"Streak", learn:"Learn", practice:"Mission Practice",
      learnTitle:"Make a classroom array", learnHelp:"Choose the number of rows and chairs in each row.", rows:"Rows", cols:"Chairs in each row", build:"Arrange chairs",
      learnStatement:(r,c)=>`${r} rows × ${c} chairs = ${r*c} chairs`,
      mission:"MISSION", missionTitle:"Get the Classroom Ready!", missionHelp:"Complete 10 correct chair arrangements before the pupils arrive.", comicGreat:"Great!", missionProgress:n=>`Classroom ready: ${n}/10`,
      practiceTitle:"Build the target array", anyTable:"Any", tapHelp:"Read the challenge, build the array, then count the chairs yourself.", dragHint:"Drag across the grid to select a rectangle. Tap a square to adjust.", table:"Times table",
      targetEquation:(r,c)=>`${r} × ${c}`,
      targetRows:(r,c)=>`${r} × ${c}`,
      targetWords:(r,c)=>`${r} × ${c}`,
      comicTask:(r,c)=>`${r} × ${c}`,
      countPrompt:"Count the chairs yourself", coach:"Build the array carefully. Then count all the chairs and type your total.",
      totalQuestion:"How many chairs altogether?", typeTotal:"Type total", chairsUnit:"chairs", check:"Check array & total", clear:"Clear chairs", newQuestion:"New challenge",
      need:"Your array is not complete yet.", enterTotal:"Type the total number of chairs before checking.", wrongTotal:"Your array is correct. Count all the chairs again and check your total.",
      correct:(r,c,total)=>`Excellent! ${r} × ${c} = ${total} chairs. ⭐`,
      swapped:(r,c)=>`The number of chairs may be right, but the rows are turned. This task asks for ${r} rows of ${c}.`,
      gaps:"Make one complete rectangle with no gaps.", wrongDims:(r,c)=>`Check the shape again. The target is ${r} rows of ${c}.`, solved:"This classroom arrangement is complete. Choose a new challenge.",
      greatJob:"Great job!", classroomReady:"Classroom Ready!", popupText:(r,c)=>`You correctly arranged ${r} ${r===1?"row":"rows"} with ${c} ${c===1?"chair":"chairs"} in each row.`, close:"Close", nextChallenge:"Next Challenge →", seeResult:"See Mission Result →",
      missionCompleteKicker:"MISSION COMPLETE", missionCompleteTitle:"The classroom is ready!", missionCompleteStats:(a,c)=>`You completed 10 correct arrangements with ${c} correct answers from ${a} checks.`, restartMission:"Prepare another classroom", backHome:"Back to MMQ! Home"
    },
    zh: {
      home:"MMQ! 主页", stage:"认知支持", title:"椅子排列", subtitle:"在课室情境中建立乘法阵列。",
      stars:"星星", streak:"连续答对", learn:"学习", practice:"任务练习",
      learnTitle:"建立课室阵列", learnHelp:"选择行数和每行椅子数量。", rows:"行数", cols:"每行椅子", build:"排列椅子",
      learnStatement:(r,c)=>`${r} 行 × 每行 ${c} 张 = ${r*c} 张椅子`,
      mission:"任务", missionTitle:"把课室准备好！", missionHelp:"在同学到来前，完成 10 个正确的椅子排列。", comicGreat:"太棒了！", missionProgress:n=>`课室准备进度：${n}/10`,
      practiceTitle:"建立目标阵列", anyTable:"任意", tapHelp:"阅读题目，建立阵列，再自己数椅子的总数。", dragHint:"拖动选择一个长方形阵列；也可以点击单个格子进行调整。", table:"乘法表",
      targetEquation:(r,c)=>`${r} × ${c}`,
      targetRows:(r,c)=>`${r} × ${c}`,
      targetWords:(r,c)=>`${r} × ${c}`,
      comicTask:(r,c)=>`${r} × ${c}`,
      countPrompt:"请自己数椅子", coach:"先把阵列排好，再数一数所有椅子，并输入总数。",
      totalQuestion:"一共有多少张椅子？", typeTotal:"输入总数", chairsUnit:"张椅子", check:"检查阵列和总数", clear:"清除椅子", newQuestion:"新挑战",
      need:"阵列还没有完成。", enterTotal:"检查前，请输入椅子的总数。", wrongTotal:"阵列正确。请再数一次所有椅子，并检查总数。",
      correct:(r,c,total)=>`答对了！${r} × ${c} = ${total} 张椅子。⭐`,
      swapped:(r,c)=>`椅子总数可能正确，但方向转了。这题要求 ${r} 行、每行 ${c} 张。`,
      gaps:"请排成一个完整长方形，中间不要有空格。", wrongDims:(r,c)=>`再检查形状。目标是 ${r} 行、每行 ${c} 张。`, solved:"这个椅子排列已经完成，请选择新挑战。",
      greatJob:"做得好！", classroomReady:"课室准备好了！", popupText:(r,c)=>`你正确排列了 ${r} 行，每行 ${c} 张椅子。`, close:"关闭", nextChallenge:"下一题 →", seeResult:"查看任务结果 →",
      missionCompleteKicker:"任务完成", missionCompleteTitle:"课室准备好了！", missionCompleteStats:(a,c)=>`你进行了 ${a} 次检查，完成了 ${c} 个正确排列，并完成全部 10 个任务。`, restartMission:"再准备一个课室", backHome:"返回 MMQ! 主页"
    }
  };

  const tr = () => T[lang];

  let stars=0, streak=0, targetRows=2, targetCols=2, promptStyle=0;
  let placed=new Set(), missionCorrect=0, checks=0, questionSolved=false;
  let dragStartIndex=null, dragCurrentIndex=null, dragActive=false, dragMoved=false, suppressNextClick=false, dragStartX=0, dragStartY=0;

  function applyLanguage(){
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : "en-GB";
    safeSet("mmq_lang",lang);
    document.querySelectorAll("[data-i18n]").forEach(el=>{
      const k=el.dataset.i18n;
      if(typeof tr()[k] === "string") el.textContent=tr()[k];
    });
    $("homeLink").href = lang === "zh" ? "../../START_HERE_ZH_CN.html" : "../../START_HERE_EN_GB.html";
    $("modalHomeLink").href = $("homeLink").href;
    $("langEn").setAttribute("aria-pressed",lang === "en");
    $("langZh").setAttribute("aria-pressed",lang === "zh");

    const bannerImg=$("missionBannerImage");
    if(bannerImg){
      bannerImg.src = lang === "zh" ? "assets/mission_banner_zh.png" : "assets/mission_banner_en.png";
      bannerImg.alt = lang === "zh"
        ? "任务漫画横幅"
        : "Mission comic banner";
    }

    const successImg=$("successReferenceArt");
    if(successImg){
      successImg.src = lang === "zh" ? "assets/correct_answer_zh.png" : "assets/correct_answer_en.png";
      successImg.alt = lang === "zh"
        ? "太棒了！课室准备好了！你已正确排列椅子。"
        : "Great job! Classroom Ready! You arranged the chairs correctly.";
    }

    renderLearnStatement();
    renderPracticeLabels();
    renderMission();
  }

  function setLang(x){ lang=x === "zh" ? "zh" : "en"; applyLanguage(); }

  function switchMode(mode){
    const learn=mode === "learn";
    $("learnPanel").classList.toggle("hidden",!learn);
    $("practicePanel").classList.toggle("hidden",learn);
    $("learnTab").classList.toggle("active",learn);
    $("practiceTab").classList.toggle("active",!learn);
    if(!learn && $("practiceGrid").children.length===0) newQuestion();
  }

  function makeCell(occupied=false){
    const b=document.createElement("button");
    b.type="button";
    b.className="chair-cell"+(occupied?" occupied":"");
    b.setAttribute("aria-pressed",occupied?"true":"false");
    return b;
  }

  function buildLearn(){
    const r=M.clamp(parseInt($("rowsInput").value,10)||1,1,10);
    const c=M.clamp(parseInt($("colsInput").value,10)||1,1,10);
    $("rowsInput").value=r; $("colsInput").value=c;
    const g=$("learnGrid");
    g.innerHTML="";
    g.style.setProperty("--cols",c);
    for(let i=0;i<r*c;i++) g.appendChild(makeCell(true));
    renderLearnStatement(r,c);
  }

  function renderLearnStatement(r=parseInt($("rowsInput").value,10)||3,c=parseInt($("colsInput").value,10)||4){
    $("learnStatement").textContent=tr().learnStatement(r,c);
  }

  function newQuestion(){
    if(missionCorrect>=10) return;
    const tableChoice=$("tableSelect").value;
    targetCols=tableChoice === "any" ? M.randInt(2,9) : M.clamp(parseInt(tableChoice,10)||2,2,9);
    targetRows=M.randInt(1,9);
    promptStyle=M.randInt(0,2);
    placed=new Set();
    questionSolved=false;
    buildPracticeGrid();
    $("totalAnswer").value="";
    $("feedback").className="feedback";
    $("feedback").textContent="";
    $("checkBtn").disabled=false;
    renderPracticeLabels();
    renderComicTask();
  }

  function buildPracticeGrid(){
    const g=$("practiceGrid");
    g.innerHTML="";
    for(let i=0;i<100;i++){
      const cell=makeCell(false);
      cell.dataset.index=i;
      cell.setAttribute("aria-label",`Grid ${i+1}`);
      cell.addEventListener("click",e=>{
        if(suppressNextClick && e.detail!==0){ suppressNextClick=false; return; }
        suppressNextClick=false;
        toggleChair(i,cell);
      });
      g.appendChild(cell);
    }

    g.addEventListener("pointerdown",startGridDrag);
    g.addEventListener("pointermove",moveGridDrag);
    g.addEventListener("pointerup",endGridDrag);
    g.addEventListener("pointercancel",cancelGridDrag);
  }

  function cellIndexFromPoint(x,y){
    const el=document.elementFromPoint(x,y);
    const cell=el && el.closest ? el.closest("#practiceGrid .chair-cell") : null;
    return cell ? parseInt(cell.dataset.index,10) : null;
  }

  function rectangleIndices(a,b){
    const ar=Math.floor(a/10), ac=a%10;
    const br=Math.floor(b/10), bc=b%10;
    const minR=Math.min(ar,br), maxR=Math.max(ar,br);
    const minC=Math.min(ac,bc), maxC=Math.max(ac,bc);
    const out=[];
    for(let r=minR;r<=maxR;r++){
      for(let c=minC;c<=maxC;c++) out.push(r*10+c);
    }
    return out;
  }

  function paintPlaced(indices){
    placed=new Set(indices);
    document.querySelectorAll("#practiceGrid .chair-cell").forEach(cell=>{
      const idx=parseInt(cell.dataset.index,10);
      const on=placed.has(idx);
      cell.classList.toggle("occupied",on);
      cell.setAttribute("aria-pressed",on?"true":"false");
    });
    renderPracticeLabels();
  }

  function startGridDrag(e){
    if(questionSolved || !e.isPrimary) return;
    if(e.pointerType==="mouse" && e.button!==0) return;
    const cell=e.target.closest(".chair-cell");
    if(!cell) return;
    dragStartIndex=parseInt(cell.dataset.index,10);
    dragCurrentIndex=dragStartIndex;
    dragActive=true;
    dragMoved=false;
    dragStartX=e.clientX;
    dragStartY=e.clientY;
    $("practiceGrid").classList.add("drag-selecting");
    try { $("practiceGrid").setPointerCapture(e.pointerId); } catch(_) {}
  }

  function moveGridDrag(e){
    if(!dragActive || questionSolved) return;
    const dx=e.clientX-dragStartX;
    const dy=e.clientY-dragStartY;
    if(!dragMoved && Math.hypot(dx,dy)<6) return;
    const idx=cellIndexFromPoint(e.clientX,e.clientY);
    if(idx===null || idx===dragCurrentIndex) return;
    dragCurrentIndex=idx;
    dragMoved=true;
    paintPlaced(rectangleIndices(dragStartIndex,dragCurrentIndex));
  }

  function finishGridDrag(e,cancel=false){
    if(!dragActive) return;
    const g=$("practiceGrid");
    if(!cancel){
      const idx=cellIndexFromPoint(e.clientX,e.clientY);
      if(dragMoved){
        if(idx!==null && idx!==dragStartIndex){
          dragCurrentIndex=idx;
          paintPlaced(rectangleIndices(dragStartIndex,dragCurrentIndex));
        }
        suppressNextClick=true;
      }else if(dragStartIndex!==null){
        const cell=g.querySelector(`.chair-cell[data-index="${dragStartIndex}"]`);
        if(cell) toggleChair(dragStartIndex,cell);
        suppressNextClick=true;
      }
    }
    dragActive=false;
    dragStartIndex=null;
    dragCurrentIndex=null;
    g.classList.remove("drag-selecting");
    try { g.releasePointerCapture(e.pointerId); } catch(_) {}
  }

  function endGridDrag(e){ finishGridDrag(e,false); }
  function cancelGridDrag(e){ finishGridDrag(e,true); }

  function toggleChair(i,cell){
    if(questionSolved) return;
    if(placed.has(i)){
      placed.delete(i);
      cell.classList.remove("occupied");
      cell.setAttribute("aria-pressed","false");
    }else{
      if(placed.size>=targetRows*targetCols) return;
      placed.add(i);
      cell.classList.add("occupied");
      cell.setAttribute("aria-pressed","true");
    }
    renderPracticeLabels();
  }

  function clearPlaced(){
    if(questionSolved) return;
    placed.clear();
    $("totalAnswer").value="";
    document.querySelectorAll("#practiceGrid .chair-cell").forEach(c=>{
      c.classList.remove("occupied");
      c.setAttribute("aria-pressed","false");
    });
    renderPracticeLabels();
    $("feedback").className="feedback";
    $("feedback").textContent="";
  }

  function currentTarget(){
    return `${targetRows} × ${targetCols}`;
  }

  function renderPracticeLabels(){
    if($("targetText")) $("targetText").textContent=currentTarget();
    if($("chairCount")) $("chairCount").textContent=tr().countPrompt;
    if($("coachText")) $("coachText").textContent=tr().coach;
    $("starsCount").textContent=stars;
    $("streakCount").textContent=streak;
    renderComicTask();
  }

  function bounds(){
    if(!placed.size) return null;
    const pts=[...placed].map(i=>({r:Math.floor(i/10),c:i%10}));
    return {
      minR:Math.min(...pts.map(p=>p.r)), maxR:Math.max(...pts.map(p=>p.r)),
      minC:Math.min(...pts.map(p=>p.c)), maxC:Math.max(...pts.map(p=>p.c))
    };
  }

  function renderChairArray(container,rows,cols,mode="comic"){
    if(!container) return;
    container.innerHTML="";
    container.style.setProperty("--array-cols",String(cols));
    container.style.setProperty("--array-rows",String(rows));

    const maxW = mode === "popup" ? 420 : 190;
    const maxH = mode === "popup" ? 285 : 160;
    const gap = mode === "popup" ? 5 : 2;
    const cell = Math.max(mode === "popup" ? 28 : 12, Math.min(mode === "popup" ? 52 : 20, Math.floor(Math.min((maxW - gap*(cols-1)) / cols, (maxH - gap*(rows-1)) / rows))));
    container.style.setProperty("--cell-size", `${cell}px`);
    container.style.setProperty("--grid-gap", `${gap}px`);
    container.style.width = `${cols * cell + Math.max(0, cols-1) * gap}px`;
    container.style.height = `${rows * cell + Math.max(0, rows-1) * gap}px`;

    const total=rows*cols;
    for(let i=0;i<total;i++){
      const img=document.createElement("img");
      img.src="assets/chair.png";
      img.alt="";
      img.className=mode === "popup" ? "popup-chair" : "comic-chair";
      container.appendChild(img);
    }
  }

  function renderComicTask(){
    if(!$('comicTaskBubble') || !$('comicChairGrid')) return;
    $('comicTaskBubble').textContent=tr().comicTask(targetRows,targetCols);
    renderChairArray($('comicChairGrid'),targetRows,targetCols,'comic');
  }

  function renderMission(){
    if(!$("missionProgressText")) return;
    $("missionProgressText").textContent=tr().missionProgress(missionCorrect);
    $("missionProgressFill").style.width=`${missionCorrect*10}%`;
    $("missionProgress").setAttribute("aria-valuenow",String(missionCorrect));

    const starsWrap=$("missionStars");
    starsWrap.innerHTML="";
    for(let i=0;i<10;i++){
      const s=document.createElement("span");
      s.className="progress-star"+(i<missionCorrect?" earned":"");
      s.textContent="★";
      starsWrap.appendChild(s);
    }
  }

  function resetMission(){
    stars=0; streak=0; missionCorrect=0; checks=0; questionSolved=false;
    $("missionComplete").classList.add("hidden");
    $("answerCelebration").classList.add("hidden");
    renderMission();
    newQuestion();
    renderPracticeLabels();
  }

  function showComplete(){
    $("missionCompleteStats").textContent=tr().missionCompleteStats(checks,stars);
    $("missionComplete").classList.remove("hidden");
    confetti(70);
  }

  function showAnswerCelebration(){
    $("answerCelebrationText").textContent=tr().popupText(targetRows,targetCols);
    $("answerEquation").textContent=`${targetRows} × ${targetCols} = ${targetRows*targetCols}`;
    renderChairArray($("popupChairGrid"),targetRows,targetCols,"popup");
    $("nextChallengeBtn").textContent = missionCorrect>=10 ? tr().seeResult : tr().nextChallenge;
    $("answerCelebration").classList.remove("hidden");
    confetti(35);
  }

  function closeAnswerPopup(){ $("answerCelebration").classList.add("hidden"); }

  function nextFromPopup(){
    closeAnswerPopup();
    if(missionCorrect>=10){ showComplete(); return; }
    newQuestion();
    window.scrollTo({top:$("practicePanel").offsetTop-10,behavior:"smooth"});
  }

  function check(){
    const fb=$("feedback");
    if(questionSolved){ fb.className="feedback good"; fb.textContent=tr().solved; return; }

    checks++;
    const total=targetRows*targetCols;

    if(!$("totalAnswer").value.trim()){
      streak=0; renderPracticeLabels();
      fb.className="feedback bad"; fb.textContent=tr().enterTotal; return;
    }

    const raw=$("totalAnswer").value.trim();
    const typed=/^\d+$/.test(raw)?Number(raw):NaN;
    if(placed.size!==total){
      streak=0; renderPracticeLabels();
      fb.className="feedback bad"; fb.textContent=tr().need; return;
    }

    const b=bounds();
    const rows=b.maxR-b.minR+1, cols=b.maxC-b.minC+1;
    let complete=true;
    for(let r=b.minR;r<=b.maxR;r++){
      for(let c=b.minC;c<=b.maxC;c++){
        if(!placed.has(r*10+c)) complete=false;
      }
    }

    if(complete && rows===targetRows && cols===targetCols){
      if(typed!==total){
        streak=0; renderPracticeLabels();
        fb.className="feedback bad"; fb.textContent=tr().wrongTotal;
        $("totalAnswer").focus(); $("totalAnswer").select(); return;
      }

      questionSolved=true;
      stars++; streak++;
      missionCorrect=Math.min(10,missionCorrect+1);
      $("checkBtn").disabled=true;
      renderPracticeLabels();
      renderMission();
      fb.className="feedback good";
      fb.textContent=tr().correct(targetRows,targetCols,total);
      setTimeout(showAnswerCelebration,260);
      return;
    }

    streak=0;
    renderPracticeLabels();
    fb.className="feedback bad";
    if(!complete) fb.textContent=tr().gaps;
    else if(rows===targetCols && cols===targetRows) fb.textContent=tr().swapped(targetRows,targetCols);
    else fb.textContent=tr().wrongDims(targetRows,targetCols);
  }

  function confetti(count=28){
    const layer=$("confetti");
    const colors=["#ffd86b","#4d83df","#4ab7a5","#ff8678","#8978d4"];
    for(let i=0;i<count;i++){
      const e=document.createElement("i");
      e.className="confetti-piece";
      e.style.left=Math.random()*100+"vw";
      e.style.background=colors[i%colors.length];
      e.style.animationDelay=(Math.random()*.18)+"s";
      layer.appendChild(e);
      setTimeout(()=>e.remove(),1500);
    }
  }

  $("langEn").addEventListener("click",()=>setLang("en"));
  $("langZh").addEventListener("click",()=>setLang("zh"));
  $("learnTab").addEventListener("click",()=>switchMode("learn"));
  $("practiceTab").addEventListener("click",()=>switchMode("practice"));
  $("buildLearnBtn").addEventListener("click",buildLearn);
  $("newBtn").addEventListener("click",newQuestion);
  $("clearBtn").addEventListener("click",clearPlaced);
  $("checkBtn").addEventListener("click",check);
  $("tableSelect").addEventListener("change",newQuestion);
  $("restartMissionBtn").addEventListener("click",resetMission);
  $("closeAnswerCelebration").addEventListener("click",closeAnswerPopup);
  $("closePopupBtn").addEventListener("click",closeAnswerPopup);
  $("nextChallengeBtn").addEventListener("click",nextFromPopup);
  $("totalAnswer").addEventListener("keydown",e=>{ if(e.key==="Enter") check(); });
  $("answerCelebration").addEventListener("click",e=>{ if(e.target===$("answerCelebration")) closeAnswerPopup(); });

  applyLanguage();
  buildLearn();
  renderMission();
  renderPracticeLabels();
})();
