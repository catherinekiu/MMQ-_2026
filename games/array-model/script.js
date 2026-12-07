(() => {
  "use strict";
  const M=window.MMQMath,$=id=>document.getElementById(id);
  const safeGet=k=>{try{return localStorage.getItem(k)}catch(_){return null}};
  const safeSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(_){} };
  const params=new URLSearchParams(location.search);
  let lang=((params.get("lang")||safeGet("mmq_lang")||"en").toLowerCase().startsWith("zh"))?"zh":"en";
  let soundOn=safeGet("mmq_sound")!=="off",audioCtx=null;

  const T={
    en:{home:"MMQ! Home",stage:"Cognitive Support",title:"Array Model",subtitle:"See multiplication as rows and equal groups.",learn:"Learn",practice:"Mission Practice",buildArray:"Build an array",learnHelp:"Choose rows and items in each row, then tap squares to count.",rows:"Rows",eachRow:"In each row",build:"Build",meaning:"Meaning",equation:"Equation",addition:"Repeated addition",rowGuide:"Rows",colGuide:"Items in each row",count:n=>`Selected squares: ${n}`,meaningText:(r,c)=>`${r} rows with ${c} in each row`,mission:"MISSION",missionTitle:"Build Array City!",missionHelp:"Complete 10 challenges. Every completed challenge unlocks one city building.",missionProgress:n=>`Buildings unlocked: ${n}/10`,practiceTitle:"Connect multiplication to repeated addition",practiceHelp:"Choose the repeated addition that represents the multiplication fact.",table:"Times table",any:"Any",score:(c,a)=>`Completed: ${c} • Checks: ${a}`,newQuestion:"New challenge",qEquation:(r,c)=>`${r} × ${c} = ?`,qRows:(r,c)=>`Which repeated addition represents ${r} rows of ${c}?`,qGroups:(r,c)=>`Which repeated addition represents ${r} equal groups of ${c}?`,additionCorrect:"Good! Now count the squares and type the total.",wrongAddition:(r,c)=>`Try again. ${r} × ${c} means ${r} equal groups of ${c}. Add ${c} a total of ${r} times.`,totalSquaresQuestion:"Now count the squares. How many altogether?",checkTotal:"Check total",typeTotal:"Type total",enterTotal:"Type the total number of squares.",wrongTotal:"Count the squares again. Use the hint if you need the visual array.",correctFact:(r,c)=>`Excellent! ${r} × ${c} = ${r*c} squares. ⭐`,showHint:"Show hint",hideHint:"Hide hint",hintPrompt:"Need help? Click the hint button to reveal the array.",hintCaption:(r,c)=>`Hint: ${r} rows of ${c}`,soundOn:"Sound on",soundOff:"Sound off",missionCompleteKicker:"MISSION COMPLETE",missionCompleteTitle:"Array City is complete!",missionCompleteStats:(a,c)=>`You completed all 10 buildings with ${c} correct challenges from ${a} checks.`,restartMission:"Build another city",backHome:"Back to MMQ! Home"},
    zh:{home:"MMQ! 主页",stage:"认知支持",title:"阵列模型",subtitle:"把乘法看成“行”和“每行相同数量”。",learn:"学习",practice:"任务练习",buildArray:"建立阵列",learnHelp:"选择行数和每行数量，再点击方格进行点数。",rows:"行数",eachRow:"每行数量",build:"建立",meaning:"意义",equation:"算式",addition:"重复加法",rowGuide:"行",colGuide:"每行数量",count:n=>`已选方格：${n}`,meaningText:(r,c)=>`${r} 行，每行 ${c} 个`,mission:"任务",missionTitle:"建造阵列城市！",missionHelp:"完成 10 个挑战。每完成一题，就解锁一座城市建筑。",missionProgress:n=>`已解锁建筑：${n}/10`,practiceTitle:"乘法与重复加法",practiceHelp:"选择能够表示这个乘法算式的重复加法。",table:"乘法表",any:"不限",score:(c,a)=>`完成：${c} • 检查：${a}`,newQuestion:"新挑战",qEquation:(r,c)=>`${r} × ${c} = ?`,qRows:(r,c)=>`哪一个重复加法表示 ${r} 行，每行 ${c} 个？`,qGroups:(r,c)=>`哪一个重复加法表示 ${r} 组，每组 ${c} 个？`,additionCorrect:"很好！现在数一数方格，并输入总数。",wrongAddition:(r,c)=>`再试一次。${r} × ${c} 表示 ${r} 组，每组 ${c} 个，也就是把 ${c} 加 ${r} 次。`,totalSquaresQuestion:"现在数方格。一共有多少个？",checkTotal:"检查总数",typeTotal:"输入总数",enterTotal:"请输入方格的总数。",wrongTotal:"请再数一次方格。如果需要，可以点击提示查看阵列。",correctFact:(r,c)=>`答对了！${r} × ${c} = ${r*c} 个方格。⭐`,showHint:"显示提示",hideHint:"隐藏提示",hintPrompt:"需要帮助吗？点击提示按钮即可显示阵列。",hintCaption:(r,c)=>`提示：${r} 行，每行 ${c} 个`,soundOn:"声音开启",soundOff:"声音关闭",missionCompleteKicker:"任务完成",missionCompleteTitle:"阵列城市建成了！",missionCompleteStats:(a,c)=>`你进行了 ${a} 次检查，完成 ${c} 个正确挑战，并成功建成全部 10 座建筑。`,restartMission:"再建一座城市",backHome:"返回 MMQ! 主页"}
  };
  const tr=()=>T[lang];
  let learn={rows:3,cols:4,selected:0};
  let practice={rows:2,cols:3,correct:0,attempts:0,additionCorrect:false,completed:false,hintShown:false,missionCorrect:0};
  const buildingPositions=[[10,16,15],[31,18,15],[53,17,15],[72,22,14],[18,43,15],[43,43,15],[67,43,15],[7,67,15],[37,69,15],[70,68,15]];

  function setLanguage(next){lang=next==="zh"?"zh":"en";safeSet("mmq_lang",lang);document.documentElement.lang=lang==="zh"?"zh-Hans":"en-GB";document.querySelectorAll("[data-i18n]").forEach(el=>{const k=el.dataset.i18n;if(typeof tr()[k]==="string")el.textContent=tr()[k]});$("homeLink").href=lang==="zh"?"../../START_HERE_ZH_CN.html":"../../START_HERE_EN_GB.html";$("modalHomeLink").href=$("homeLink").href;$("langEn").setAttribute("aria-pressed",lang==="en");$("langZh").setAttribute("aria-pressed",lang==="zh");updateLearnText();renderPracticeText();renderHintState();renderSoundState();renderMission()}
  function sumString(addend,times){return Array.from({length:times},()=>String(addend)).join(" + ")+` = ${addend*times}`}
  function updateLearnText(){const {rows:r,cols:c}=learn;$("conceptText").textContent=tr().meaningText(r,c);$("equationText").textContent=`${r} × ${c} = ${r*c}`;$("additionText").textContent=sumString(c,r);$("countText").textContent=tr().count(learn.selected)}
  function makeGrid(el,rows,cols,interactive){el.innerHTML="";el.style.setProperty("--cols",cols);for(let i=0;i<rows*cols;i++){const cell=document.createElement(interactive?"button":"div");cell.className="array-cell";if(interactive){cell.type="button";cell.setAttribute("aria-label",String(i+1));cell.addEventListener("click",()=>{cell.classList.toggle("selected");learn.selected+=cell.classList.contains("selected")?1:-1;$("countText").textContent=tr().count(learn.selected);playTone("tap")})}el.appendChild(cell)}}
  function buildLearn(){const r=M.clamp(parseInt($("factor1").value,10)||1,1,10),c=M.clamp(parseInt($("factor2").value,10)||1,1,10);$("factor1").value=r;$("factor2").value=c;learn={rows:r,cols:c,selected:0};makeGrid($("learnGrid"),r,c,true);updateLearnText();playTone("new")}
  function switchMode(mode){const isLearn=mode==="learn",wasLearn=!$("learnPanel").classList.contains("hidden");document.body.classList.toggle("practice-active",!isLearn);$("learnPanel").classList.toggle("hidden",!isLearn);$("practicePanel").classList.toggle("hidden",isLearn);$("learnTab").classList.toggle("active",isLearn);$("practiceTab").classList.toggle("active",!isLearn);if(!isLearn&&wasLearn)newQuestion()}
  function updateScore(){$("scoreText").textContent=tr().score(practice.correct,practice.attempts)}
  function selectedTable(){const v=$("tableSelect").value;return v==="any"?null:M.clamp(parseInt(v,10)||2,2,10)}
  function repeatedAddition(addend,times){return Array.from({length:times},()=>String(addend)).join(" + ")}
  function smartRepeatedAdditionOptions(r,c){
  const correct={addend:c,times:r,ok:true},candidates=[];
  const add=(times,addend)=>{
    const t=Math.round(times),a=Math.round(addend);
    if(t<1||a<1||(t===r&&a===c))return;
    if(candidates.some(x=>x.times===t&&x.addend===a))return;
    candidates.push({times:t,addend:a,ok:false});
  };

  // Purposeful misconception: reverse groups and items per group.
  // Example: 9 × 4 -> 9 + 9 + 9 + 9.
  if(r!==c)add(c,r);

  // Near-miss representations.
  add(r-1,c);
  add(r+1,c);
  add(r,c-1);
  add(r,c+1);
  add(Math.max(1,r-2),c);
  add(r+2,c);
  add(r,Math.max(1,c-2));
  add(r,c+2);

  const picked=[];
  if(r!==c){
    const reversed=candidates.find(x=>x.times===c&&x.addend===r);
    if(reversed)picked.push(reversed);
  }

  for(const opt of M.shuffle(candidates)){
    if(picked.some(x=>x.times===opt.times&&x.addend===opt.addend))continue;
    picked.push(opt);
    if(picked.length===3)break;
  }

  let step=1;
  while(picked.length<3){
    add(r+step,c+step);
    add(Math.max(1,r-step),c+step);
    for(const opt of candidates){
      if(!picked.some(x=>x.times===opt.times&&x.addend===opt.addend)){
        picked.push(opt);
        if(picked.length===3)break;
      }
    }
    step++;
  }

  return M.shuffle([correct,...picked.slice(0,3)])
    .map(opt=>({...opt,label:repeatedAddition(opt.addend,opt.times)}));
}

  function questionText(){const {rows:r,cols:c}=practice;return tr().qEquation(r,c)}
  function newQuestion(){
  if(practice.missionCorrect>=10)return;
  const table=selectedTable();
  practice.rows=M.randInt(2,10);
  practice.cols=table||M.randInt(2,10);
  practice.additionCorrect=false;
  practice.completed=false;
  practice.hintShown=false;
  makeGrid($("practiceGrid"),practice.rows,practice.cols,false);
  $("feedback").className="feedback";
  $("feedback").textContent="";
  $("totalSquares").value="";
  $("countStep").classList.add("hidden");
  renderPracticeText();
  renderOptions();
  renderHintState();
  playTone("new");
}
  function renderPracticeText(){if(!$("questionText"))return;const {rows:r,cols:c}=practice;$("practiceCaption").textContent=tr().hintCaption(r,c);$("questionText").textContent=questionText();updateScore()}
  function renderHintState(){
    const shown=practice.hintShown;
    const panel=$("hintPanel");
    const layout=$("practiceLayout");
    if(panel)panel.classList.toggle("hidden",!shown);
    if(layout)layout.classList.toggle("hint-open",shown);
    $("hintPrompt").classList.toggle("hidden",shown);
    $("hintBtnText").textContent=shown?tr().hideHint:tr().showHint;
    $("hintBtn").setAttribute("aria-expanded",shown?"true":"false");
  }
  function toggleHint(){practice.hintShown=!practice.hintShown;renderHintState();playTone(practice.hintShown?"hint":"tap")}
  function renderOptions(){const opts=smartRepeatedAdditionOptions(practice.rows,practice.cols),box=$("answerOptions");box.innerHTML="";opts.forEach(opt=>{const b=document.createElement("button");b.type="button";b.className="answer-btn repeated-addition-option";b.textContent=opt.label;b.dataset.correct=opt.ok?"true":"false";b.addEventListener("click",()=>answerAddition(b,opt));box.appendChild(b)})}

  function buildMissionLayer(){const layer=$("buildingLayer");layer.innerHTML="";for(let i=0;i<10;i++){const img=document.createElement("img");img.src=`assets/building_${i+1}.png`;img.alt="";img.className="mission-building";img.dataset.index=String(i);img.style.left=`${buildingPositions[i][0]}%`;img.style.top=`${buildingPositions[i][1]}%`;img.style.width=`${buildingPositions[i][2]}%`;layer.appendChild(img)}}
  function renderMission(){if(!$("missionProgressText"))return;const n=practice.missionCorrect;$("missionProgressText").textContent=tr().missionProgress(n);$("missionStars").textContent="⭐".repeat(Math.min(n,10));$("missionProgressFill").style.width=`${n*10}%`;$("missionProgress").setAttribute("aria-valuenow",String(n));document.querySelectorAll(".mission-building").forEach((img,i)=>img.classList.toggle("unlocked",i<n))}
  function resetMission(){practice.correct=0;practice.attempts=0;practice.missionCorrect=0;$("missionComplete").classList.add("hidden");renderMission();updateScore();newQuestion()}
  function showMissionComplete(){$("missionCompleteStats").textContent=tr().missionCompleteStats(practice.attempts,practice.correct);$("missionComplete").classList.remove("hidden");playTone("complete");celebrate(true)}

  function ensureAudio(){if(!soundOn)return null;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;if(!audioCtx)audioCtx=new AC();if(audioCtx.state==="suspended")audioCtx.resume().catch(()=>{});return audioCtx}
  function beep(ctx,freq,start,duration,volume=.055,type="sine"){const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,start);gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.012);gain.gain.exponentialRampToValueAtTime(.0001,start+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start(start);osc.stop(start+duration+.02)}
  function playTone(kind){const ctx=ensureAudio();if(!ctx)return;const t=ctx.currentTime+.015;if(kind==="correct"){beep(ctx,523.25,t,.13,.06);beep(ctx,659.25,t+.10,.14,.055);beep(ctx,783.99,t+.21,.20,.06)}else if(kind==="complete"){beep(ctx,523.25,t,.13,.06);beep(ctx,659.25,t+.12,.14,.055);beep(ctx,783.99,t+.24,.16,.06);beep(ctx,1046.5,t+.38,.30,.065)}else if(kind==="wrong"){beep(ctx,220,t,.18,.045,"triangle");beep(ctx,174.61,t+.10,.22,.04,"triangle")}else if(kind==="hint"){beep(ctx,659.25,t,.09,.035);beep(ctx,880,t+.08,.13,.04)}else if(kind==="new")beep(ctx,440,t,.07,.025);else beep(ctx,520,t,.05,.022)}
  function renderSoundState(){$("soundIcon").textContent=soundOn?"🔊":"🔇";$("soundText").textContent=soundOn?tr().soundOn:tr().soundOff;$("soundBtn").setAttribute("aria-pressed",soundOn?"true":"false")}
  function toggleSound(){soundOn=!soundOn;safeSet("mmq_sound",soundOn?"on":"off");renderSoundState();if(soundOn)playTone("hint")}
  function celebrate(big=false){const layer=$("rewardLayer"),symbols=["⭐","✨","★","✦"],count=big?34:18;for(let i=0;i<count;i++){const s=document.createElement("span");s.className="reward-star";s.textContent=symbols[i%symbols.length];s.style.left=`${35+Math.random()*30}%`;s.style.top=`${38+Math.random()*14}%`;s.style.setProperty("--dx",`${(Math.random()-.5)*(big?700:420)}px`);s.style.setProperty("--dy",`${-90-Math.random()*(big?420:260)}px`);s.style.setProperty("--rot",`${(Math.random()-.5)*520}deg`);s.style.animationDelay=`${Math.random()*.1}s`;layer.appendChild(s);setTimeout(()=>s.remove(),1200)}if(!big){$("questionText").classList.remove("success-pop");void $("questionText").offsetWidth;$("questionText").classList.add("success-pop")}}

  function answerAddition(button,opt){if(practice.completed||practice.additionCorrect||practice.missionCorrect>=10)return;const fb=$("feedback");if(!opt.ok){practice.attempts++;updateScore();button.classList.add("wrong");button.disabled=true;fb.className="feedback bad";fb.textContent=tr().wrongAddition(practice.rows,practice.cols);playTone("wrong");return}practice.additionCorrect=true;button.classList.add("correct");[...$("answerOptions").querySelectorAll("button")].forEach(b=>b.disabled=true);$("countStep").classList.remove("hidden");fb.className="feedback good";fb.textContent=tr().additionCorrect;playTone("hint");if(!matchMedia("(pointer: coarse)").matches)$("totalSquares").focus()}

  function checkTotal(){if(practice.completed||!practice.additionCorrect||practice.missionCorrect>=10)return;const fb=$("feedback");const raw=$("totalSquares").value.trim();if(!raw){fb.className="feedback bad";fb.textContent=tr().enterTotal;$("totalSquares").focus();return}practice.attempts++;const typed=/^\d+$/.test(raw)?Number(raw):NaN,total=practice.rows*practice.cols;if(typed!==total){updateScore();fb.className="feedback bad";fb.textContent=tr().wrongTotal;playTone("wrong");$("totalSquares").focus();$("totalSquares").select();return}practice.completed=true;practice.correct++;practice.missionCorrect=Math.min(10,practice.missionCorrect+1);updateScore();renderMission();fb.className="feedback good";fb.textContent=tr().correctFact(practice.rows,practice.cols);playTone("correct");celebrate(false);const newest=document.querySelector(`.mission-building[data-index="${practice.missionCorrect-1}"]`);if(newest){newest.classList.add("just-unlocked");setTimeout(()=>newest.classList.remove("just-unlocked"),800)}if(practice.missionCorrect>=10)setTimeout(showMissionComplete,650)}

  $("langEn").addEventListener("click",()=>setLanguage("en"));$("langZh").addEventListener("click",()=>setLanguage("zh"));$("buildBtn").addEventListener("click",buildLearn);$("learnTab").addEventListener("click",()=>switchMode("learn"));$("practiceTab").addEventListener("click",()=>switchMode("practice"));$("newQuestionBtn").addEventListener("click",newQuestion);$("tableSelect").addEventListener("change",newQuestion);$("hintBtn").addEventListener("click",toggleHint);$("soundBtn").addEventListener("click",toggleSound);$("restartMissionBtn").addEventListener("click",resetMission);$("checkTotalBtn").addEventListener("click",checkTotal);$("totalSquares").addEventListener("keydown",e=>{if(e.key==="Enter")checkTotal()});
  buildMissionLayer();setLanguage(lang);buildLearn();renderMission();updateScore();
})();
