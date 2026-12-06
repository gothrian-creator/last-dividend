// Real-input playtest of Penny's tour + the skip path. Usage: node tour.js <outdir> <sizes>
const H=require("./h.js"),fs=require("fs");
const out=process.argv[2]||"/workspace/ld-current/t/tour"; fs.mkdirSync(out,{recursive:true});
const sizes=(process.argv[3]||"390x844").split(",").map(s=>s.split("x").map(Number));
const SHOTS=process.env.SHOTS!=="0";
function inter(a,b){const x=Math.min(a.right,b.right)-Math.max(a.left,b.left),y=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);return x>4&&y>4?Math.round(x*y):0;}
async function pstate(p){return p.evaluate(()=>{const el=document.getElementById("penny");const vis=el&&!el.hidden&&getComputedStyle(el).display!=="none";
 const q=s=>{const n=document.querySelector(s);if(!n)return null;const r=n.getBoundingClientRect();return r.width?{left:r.left,top:r.top,right:r.right,bottom:r.bottom,w:r.width,h:r.height}:null};
 const hole=el&&el.querySelector(".pn-hole");const holeOn=hole&&hole.style.display!=="none";
 return {vis,text:vis?el.querySelector(".pn-text").textContent:"",count:vis?el.querySelector(".pn-count").textContent:"",action:vis&&el.classList.contains("is-action"),passive:vis&&el.classList.contains("is-passive"),tip:vis&&el.classList.contains("is-tip"),
  box:vis?q("#penny .pn-card"):null,face:null,hole:holeOn?q("#penny .pn-hole"):null,next:vis?el.querySelector(".pn-next").textContent:"",
  overlay:!!document.querySelector("#overlay.on"),door:!!document.querySelector("#door.on"),meta:JSON.parse(localStorage.getItem("lastDividend.v1")||"{}").penny||{},
  vw:innerWidth,vh:innerHeight,scroll:[document.scrollingElement.scrollHeight,innerHeight,document.scrollingElement.scrollWidth,innerWidth]};});}
async function clickVisible(p,sels){for(const s of sels){const h=await p.$(s);if(h&&await h.isVisible().catch(()=>false)&&!(await h.isDisabled().catch(()=>false))){await h.click({timeout:3000}).catch(()=>{});return s;}}return null;}
async function startRun(p,origin){await p.goto(origin);await p.waitForTimeout(900);await p.click("#btn-new");await p.waitForTimeout(700);await p.click("#btn-start");await p.waitForTimeout(1200);
 /* every new run is a ladder run: the Card File, then the home ("Find work") and the departure card */
 for(const sel of ["#btn-cf-done","#ld-go"]){const b=await p.$(sel);if(b&&await b.isVisible()){await b.click();await p.waitForTimeout(1200);}}
 await p.waitForTimeout(1800);
 for(let i=0;i<3;i++){if(await clickVisible(p,["#fy-boss-ok"]))await p.waitForTimeout(800);}}
(async()=>{const env=await H.start(); const report={};
for(const [w,h] of sizes){const tag=w+"x"+h; const R=report[tag]={steps:[],issues:[]}; try{
 // --- A: full tour ---
 let p=await H.page(env,w,h); await startRun(p,env.origin);
 let s=await pstate(p); if(!/Penny/.test(s.text)&&!/guided/.test(s.text)) R.issues.push("no offer: "+s.text.slice(0,60));
 if(SHOTS) await p.screenshot({path:`${out}/${tag}-00-offer.png`});
 await p.click("#penny .pn-next"); await p.waitForTimeout(700);
 let last="",hidden=0,k=0;
 for(let it=0;it<140;it++){s=await pstate(p);
  if(s.scroll[0]>s.scroll[1]+1||s.scroll[2]>s.scroll[3]+1) R.issues.push("page scrolls at "+last.slice(0,30)+" "+s.scroll);
  if(!s.vis){ if(s.meta.done){break;} hidden++; if(hidden>25){ const c=await clickVisible(p,["#fy-boss-ok","#ov-ok","#fy-m-a","#fy-m-b","#fy-m-c","#df-close"]); R.steps.push({hiddenUnstick:c}); hidden=0;} await p.waitForTimeout(250); continue;}
  hidden=0;
  if(s.text!==last){k++; last=s.text; const ov=s.box&&s.hole?inter(s.box,s.hole):0;
   const off=s.hole&&(s.hole.left<-2||s.hole.top<-2||s.hole.right>s.vw+2||s.hole.bottom>s.vh+2);
   R.steps.push({k,count:s.count,next:s.next,text:s.text.slice(0,70),boxOverHole:ov,holeOff:!!off,tip:s.tip});
   if(ov>0) R.issues.push(`step ${k} (${s.count}) box covers target by ${ov}px²`);
   if(s.tip) R.issues.push("tip shown during tour: "+s.text.slice(0,50));
   if(SHOTS&&process.env.SHOTWAIT) await p.waitForTimeout(+process.env.SHOTWAIT); if(SHOTS) await p.screenshot({path:`${out}/${tag}-${String(k).padStart(2,"0")}.png`});
   await p.waitForTimeout(400);
  }
  if(s.passive){await p.waitForTimeout(500);continue;}
  // finish typing first
  if(s.action&&s.hole){ const x=(s.hole.left+s.hole.right)/2,y=(s.hole.top+s.hole.bottom)/2; await p.mouse.click(x,y); await p.waitForTimeout(1100);
    const s2=await pstate(p); if(s2.vis&&s2.text===s.text){ R.steps.push({fallback:"do-it-for-me",text:s.text.slice(0,30)}); await p.click("#penny .pn-next",{timeout:3000}).catch(()=>{}); await p.waitForTimeout(1100);} }
  else { await p.click("#penny .pn-next",{timeout:3000}).catch(()=>{}); await p.waitForTimeout(1000); }
 }
 s=await pstate(p); R.tourDone=!!s.meta.done; R.tipsOffAfterTour=!!s.meta.tipsOff; R.errorsA=p.errs.slice();
 if(SHOTS) await p.screenshot({path:`${out}/${tag}-zz-after.png`});
 await p.ctx.close();
 // --- B: skip at the offer, then play Q1 with real taps; Penny must stay hidden through the fight ---
 p=await H.page(env,w,h); await startRun(p,env.origin);
 await p.click("#penny .pn-skip"); await p.waitForTimeout(500);
 s=await pstate(p); R.skipMeta=s.meta;
 /* the seated desk (every new run is a ladder run on it): tap a prop, sign, play the fight with real taps */
 const prop=await p.$(".sd-prop"); if(!prop) R.issues.push("no deal prop on the desk"); else { const bb=await prop.boundingBox(); await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2); } await p.waitForTimeout(800);
 await clickVisible(p,["#btn-sign:not([disabled])"]);
 let pennyDuringFight=0; let fightSeen=false, quiet=0;
 for(let i=0;i<120;i++){ await p.waitForTimeout(300); s=await pstate(p); if(s.vis) pennyDuringFight++;
  if(s.door||s.overlay) quiet=0;
  if(s.door&&await p.$("#door .rw-in")){fightSeen=true; await clickVisible(p,["#rw-skip","#rw-keep","#rw-apass","#rw-take:not([disabled])"]); continue;}
  if(s.door){fightSeen=true; const c=await clickVisible(p,["#door .dc.ld-act","#door .sd-hand .dc:not(.no)","#door .dc:not(.no)"]); if(!c) await clickVisible(p,["#df-end","#df-close","#rw-skip","#rw-take:not([disabled])","#rw-keep","#rw-apass"]); continue;}
  if(s.overlay){await clickVisible(p,["#fy-boss-ok","#ov-ok","#fy-m-b","#fy-m-a"]);continue;}
  if(fightSeen&&++quiet>=6) break; }   /* the reward follows the fight: wait for ~2 s of plain desk */
 R.fightSeen=fightSeen; R.pennyFramesDuringSkippedFight=pennyDuringFight;
 if(pennyDuringFight) R.issues.push("Penny showed during a skipped tour's fight ("+pennyDuringFight+" frames)");
 await p.waitForTimeout(2500);
 // the home hub: opens from the peek, its buttons are 44px+ and on screen
 if(!(await p.$("#house-root #ld-hub"))){ const pk=await p.$("#house-peek"); if(pk&&await pk.isVisible()){await pk.click({timeout:3000}).catch(e=>R.issues.push("peek click: "+String(e).split("\n")[0].slice(0,80))); await p.waitForTimeout(1200);} }
 if(SHOTS) await p.screenshot({path:`${out}/${tag}-skip-hub.png`});
 R.hub=await p.evaluate(()=>[...document.querySelectorAll("#house-root #ld-hub button")].filter(b=>b.offsetParent!==null).map(b=>{const r=b.getBoundingClientRect();return {id:b.id||b.className.split(" ")[0],w:Math.round(r.width),h:Math.round(r.height),in:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1};}));
 if(!R.hub.length) R.issues.push("home hub did not open from the desk");
 R.hub.forEach(b=>{if(b.h<40)R.issues.push("hub btn small "+b.id+" "+b.w+"x"+b.h); if(!b.in)R.issues.push("hub btn off-screen "+b.id);});
 s=await pstate(p); if(s.scroll[0]>s.scroll[1]+1||s.scroll[2]>s.scroll[3]+1) R.issues.push("hub page scroll "+s.scroll);
 await clickVisible(p,["#house-root #ld-desk"]); await p.waitForTimeout(900);
 // case + menu (Penny replay)
 const pf=await p.$("#btn-portfolio"); R.caseBtn=!!pf;
 const mb=await p.$("#btn-menu, .sd-menu"); if(mb&&await mb.isVisible()){await mb.click({timeout:3000}).catch(e=>R.issues.push("menu click: "+String(e).split("\n")[0].slice(0,80))); await p.waitForTimeout(500); R.menuReplay=!!(await p.$("#mn-penny")); if(SHOTS) await p.screenshot({path:`${out}/${tag}-menu.png`}); await clickVisible(p,["#mn-resume"]); await p.waitForTimeout(400);} else R.menuReplay=null;
 R.errorsB=p.errs.slice(); await p.ctx.close();
 console.log(tag, JSON.stringify({done:R.tourDone,steps:R.steps.filter(x=>x.k).length,issues:R.issues,errA:R.errorsA,errB:R.errorsB,skipMeta:R.skipMeta,pennyFight:R.pennyFramesDuringSkippedFight,fight:R.fightSeen,hubBtns:(R.hub||[]).length,menu:R.menuReplay}));
}catch(e){R.issues.push("CRASH "+String(e).split("\n")[0]); console.log(tag,"CRASH",String(e).split("\n").slice(0,3).join(" | "));}
}
fs.writeFileSync(out+"/report.json",JSON.stringify(report,null,1)); await env.close();})();
