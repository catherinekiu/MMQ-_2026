/* Viewport-only adaptation. Does not modify learning or scoring logic. */
(()=>{"use strict";
 let pending=false;
 const fit=()=>{
  pending=false;
  const h=window.innerHeight, w=window.innerWidth;
  const set=(grid,rows,available)=>{
   if(!grid||!grid.getClientRects().length||!rows)return;
   const parent=grid.parentElement;
   const cols=Number(grid.style.getPropertyValue("--cols"))|| (grid.classList.contains("practice-grid")&&grid.classList.contains("chair-grid")?10:5);
   const gap=grid.closest(".mmq-board")?4:3;
   const px=Math.max(16,Math.min(76,Math.floor((available- (rows-1)*gap)/rows),Math.floor((parent.clientWidth-22-(cols-1)*gap)/cols)));
   grid.style.setProperty("--fit-cell",px+"px");
  };
  if(document.body.classList.contains("mmq-concept")){
   for(const g of document.querySelectorAll(".array-grid,.chair-grid")){
    if(!g.getClientRects().length)continue;
    const cols=Number(g.style.getPropertyValue("--cols"))||(g.classList.contains("practice-grid")&&g.classList.contains("chair-grid")?10:4);
    const rows=Math.ceil(g.children.length/cols);
    const zone=g.parentElement;
    const guides=zone.classList.contains("array-zone") ? Math.max(0,...Array.from(zone.querySelectorAll(".axis-note"),n=>n.getBoundingClientRect().height)) + 20 : 0;
    const top=zone.classList.contains("array-zone")?zone.getBoundingClientRect().top+guides:g.getBoundingClientRect().top;
    const reserve=g.id==="learnGrid"&&g.classList.contains("array-grid")&&w<820?48:45;
    set(g,rows,Math.max(110,h-top-reserve));
   }
  }
  if(document.body.classList.contains("mmq-board") && !(w>=820 && h<=800)){
   for(const g of document.querySelectorAll(".board")){
    if(!g.getClientRects().length)continue;
    const top=g.getBoundingClientRect().top+window.scrollY;
    set(g,5,Math.max(120,h-top-110));
   }
  }
 };
 const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(fit)}};
 window.addEventListener("resize",schedule);
 document.addEventListener("click",schedule);
 document.addEventListener("change",schedule);
 new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["class","hidden"]});
 schedule();
})();