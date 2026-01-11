const $ = (s)=>document.querySelector(s);
const $$ = (s)=>Array.from(document.querySelectorAll(s));

const YEARS=[2026,2031,2051];

const fmt={
  num:(n,d=1)=>(n==null? "—" : Number(n).toLocaleString(undefined,{maximumFractionDigits:d})),
  pct:(n,d=1)=>(n==null? "—" : `${fmt.num(n,d)}%`),
  million:(n,d=1)=>(n==null? "—" : `${fmt.num(n,d)}M`),
};

const STATE = {
  user: { name:"", birthYear:null, state:null, gender:"" },
  view: { year:2051, place:"India", scene:"hook" },
  data: null
};

function userLabel(){
  return (STATE.user.name && STATE.user.name.trim().length) ? STATE.user.name.trim() : "You";
}
function ageIn2051(){
  const y=Number(STATE.user.birthYear);
  if(!y || !Number.isFinite(y)) return null;
  return 2051 - y;
}

function getSeries(place, metric){
  if(!STATE.data) return null;
  if(place==="India") return STATE.data.india?.[metric]||null;
  return STATE.data.states?.[place]?.[metric]||null;
}
function getValue(place, metric, year){
  const s=getSeries(place, metric);
  if(!s) return null;
  return s[String(year)] ?? null;
}

function setYearTicks(){
  $("#yearTicks").innerHTML = YEARS.map(y=>`<span>${y}</span>`).join("");
}

function setPyramid(place,year){
  const child=getValue(place,"children_0_14_share_pct",year);
  const work=getValue(place,"working_age_15_59_share_pct",year);
  const old=getValue(place,"elderly_60_plus_share_pct",year);
  const clamp=(x)=>Math.max(0,Math.min(100,x));
  const set=(id,v)=>{ $(id).style.width = (v==null?0:clamp(v))+"%"; };
  set("#pyrChild",child); set("#pyrWork",work); set("#pyrOld",old);
  $("#pyrChildVal").textContent=child==null?"—":fmt.pct(child,1);
  $("#pyrWorkVal").textContent=work==null?"—":fmt.pct(work,1);
  $("#pyrOldVal").textContent=old==null?"—":fmt.pct(old,1);
}

function sparklineSVG(vals){
  const v=vals.filter(x=>x!=null).map(Number);
  if(!v.length) return `<svg class="spark" viewBox="0 0 64 18"></svg>`;
  const mn=Math.min(...v), mx=Math.max(...v);
  const norm=(x)=>(mx===mn)?0.5:(x-mn)/(mx-mn);
  const xs=[6,32,58];
  const pts=vals.map((x,i)=>x==null?null:[xs[i],14-norm(Number(x))*10]).filter(Boolean);
  if(pts.length<2) return `<svg class="spark" viewBox="0 0 64 18"></svg>`;
  const d=pts.map((p,i)=>i?`L ${p[0]} ${p[1]}`:`M ${p[0]} ${p[1]}`).join(" ");
  const c=pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="2.2"></circle>`).join("");
  return `<svg class="spark" viewBox="0 0 64 18"><path d="${d}"></path>${c}</svg>`;
}
function kpiEl(label,value,hint,sparkVals){
  const el=document.createElement("div");
  el.className="kpi";
  el.innerHTML=`<div class="klabel"><span>${label}</span>${sparklineSVG(sparkVals)}</div>
                <div class="kvalue">${value}</div>
                <div class="khint">${hint}</div>`;
  return el;
}

function renderSticky(){
  const year=STATE.view.year;
  const place=STATE.view.place;

  $("#yearPill").textContent=String(year);
  $("#yearValue").textContent=String(year);
  $("#yearSlider").value=String(YEARS.indexOf(year));
  $("#sourceText").textContent=STATE.data.meta.source;
  $("#footerSource").textContent=STATE.data.meta.source;

  // personalised header
  $("#stickyTitle").textContent = `${userLabel()} in 2051`;
  const a=ageIn2051();
  $("#stickyMeta").textContent = `Age: ${a==null?"—":a} • Location: ${STATE.user.state || "—"}`;

  // KPIs
  const grid=$("#kpiGrid"); grid.innerHTML="";
  const pop=YEARS.map(y=>getValue(place,"population_million",y));
  const births=YEARS.map(y=>getValue(place,"annual_births_million",y));
  const child=YEARS.map(y=>getValue(place,"children_0_14_share_pct",y));
  const work=YEARS.map(y=>getValue(place,"working_age_15_59_share_pct",y));
  const old=YEARS.map(y=>getValue(place,"elderly_60_plus_share_pct",y));
  const tfr=YEARS.map(y=>getValue(place,"tfr",y));

  grid.appendChild(kpiEl("Population (million)", fmt.million(getValue(place,"population_million",year),1), "Projected total population.", pop));
  grid.appendChild(kpiEl("Births per year (million)", fmt.million(getValue(place,"annual_births_million",year),2), "Annual births (millions).", births));
  grid.appendChild(kpiEl("Children share (0–14)", fmt.pct(getValue(place,"children_0_14_share_pct",year),1), "Share aged 0–14 (derived).", child));
  grid.appendChild(kpiEl("Working‑age share (15–59)", fmt.pct(getValue(place,"working_age_15_59_share_pct",year),1), "Share aged 15–59.", work));
  grid.appendChild(kpiEl("Elderly share (60+)", fmt.pct(getValue(place,"elderly_60_plus_share_pct",year),1), "Share aged 60+.", old));
  grid.appendChild(kpiEl("Total fertility rate (TFR)", (getValue(place,"tfr",year)==null?"—":fmt.num(getValue(place,"tfr",year),2)), "Average births per woman.", tfr));

  setPyramid(place,year);

  // micro annotation
  const scene=STATE.view.scene;
  const micro = {
    hook: `When you are <b>${a==null?"—":a}</b>, this is the demographic backdrop around you.`,
    india2051: `Ageing becomes visible by 2051: the elderly share rises while children’s share falls.`,
    cohort: `Large cohorts reshape demand: healthcare, work patterns, and city design.`,
    state: `State divergence matters: some regions age earlier than others.`,
    life: `Signals are societal: more care needs, longer working lives, changing households.`,
    zoom: `Use the slider to see how the shift builds from 2026 → 2051.`
  };
  $("#microAnno").innerHTML = `<span class="dot"></span>${micro[scene] || micro.hook}`;
}

function buildPlaceSelect(){
  const sel=$("#placeSelect");
  sel.innerHTML="";
  const places=["India", ...(Object.keys(STATE.data.states||{}))];
  places.forEach(p=>{
    const o=document.createElement("option"); o.value=p; o.textContent=p; sel.appendChild(o);
  });
  sel.value=STATE.view.place;
  sel.addEventListener("change",(e)=>{
    STATE.view.place=e.target.value;
    renderSticky();
  });
}

function setAgeNumbers(){
  const a=ageIn2051();
  $("#ageNumber").textContent = a==null? "—" : String(a);
  $$(".ageInline").forEach(el=> el.textContent = a==null? "—" : String(a));
}

function stateNarrative(){
  const st=STATE.user.state;
  if(!st) return "—";
  const eState=getValue(st,"elderly_60_plus_share_pct",2051);
  const eIndia=getValue("India","elderly_60_plus_share_pct",2051);
  const a=ageIn2051();
  if(eState==null || eIndia==null){
    return `By the time you are ${a==null?"—":a}, ${st} will have a different age structure compared to today. Explore the KPIs on the left to compare.`;
  }
  if(eState > eIndia + 2){
    return `By the time you are ${a==null?"—":a}, ${st} is projected to be among the earlier‑ageing regions in India. A larger elderly population brings different social and public needs.`;
  }
  if(eState < eIndia - 2){
    return `By the time you are ${a==null?"—":a}, ${st} is projected to remain relatively younger than the national average — though ageing accelerates after 2051.`;
  }
  return `By the time you are ${a==null?"—":a}, ${st} is projected to track close to the national ageing pattern. Small differences still matter for local planning.`;
}

function setupScrolly(){
  const steps=$$(".step");
  const map={hook:1,india2051:2,cohort:3,state:4,life:5,zoom:6};
  const io=new IntersectionObserver((entries)=>{
    entries.forEach(ent=>{
      if(!ent.isIntersecting) return;
      const el=ent.target;
      STATE.view.scene=el.getAttribute("data-scene");
      const y=Number(el.getAttribute("data-year"));
      if(YEARS.includes(y)) STATE.view.year=y;
      $("#chapterPill").textContent=`Chapter ${map[STATE.view.scene]||1} / 6`;
      renderSticky();
    });
  },{threshold:0.45});
  steps.forEach(s=>io.observe(s));
}

function yearsFromCompare(v){ return v==="2031-2051" ? [2031,2051] : [2026,2051]; }
function renderExploreChart(){
  const metric=$("#metricSelect").value;
  const [aYear,bYear]=yearsFromCompare($("#compareSelect").value);
  const places=["India", ...Object.keys(STATE.data.states||{})];

  const vals=[];
  places.forEach(p=>{
    const a=getValue(p,metric,aYear), b=getValue(p,metric,bYear);
    if(a!=null) vals.push(Number(a));
    if(b!=null) vals.push(Number(b));
  });
  const max=vals.length?Math.max(...vals):1;

  const format=(v)=>{
    if(metric.includes("pct")) return fmt.pct(v,1);
    if(metric.includes("tfr")) return fmt.num(v,2);
    return fmt.million(v,2);
  };

  const body=$("#chartBody"); body.innerHTML="";
  places.forEach(name=>{
    const a=getValue(name,metric,aYear), b=getValue(name,metric,bYear);
    const aPct=(a==null||max===0)?0:(a/max*100);
    const bPct=(b==null||max===0)?0:(b/max*100);
    const row=document.createElement("div");
    row.className="row";
    row.innerHTML=`<div class="rname">${name}</div>
      <div class="bars">
        <div class="barLine"><div class="tag">${aYear}</div><div class="track"><div class="fill a" style="width:${aPct}%"></div></div><div class="val">${a==null?"—":format(a)}</div></div>
        <div class="barLine"><div class="tag">${bYear}</div><div class="track"><div class="fill b" style="width:${bPct}%"></div></div><div class="val">${b==null?"—":format(b)}</div></div>
      </div>`;
    body.appendChild(row);
  });
}

function populateStateSelect(){
  const sel=$("#stateSelect");
  sel.innerHTML="";
  const states=Object.keys(STATE.data.states||{});
  states.forEach(st=>{
    const o=document.createElement("option"); o.value=st; o.textContent=st; sel.appendChild(o);
  });
  sel.value = states.includes("Kerala") ? "Kerala" : (states[0]||"");
}

function onFormSubmit(e){
  e.preventDefault();
  const err=$("#formError");
  err.textContent="";
  const birthYear=Number($("#birthYear").value);
  const st=$("#stateSelect").value;
  const name=$("#userName").value;
  const gender=$("#genderSelect").value;

  if(!birthYear || birthYear<1900 || birthYear>2026){
    err.textContent="Please enter a valid birth year (e.g., 1993).";
    return;
  }
  if(!st){
    err.textContent="Please select your state.";
    return;
  }

  STATE.user.birthYear=birthYear;
  STATE.user.state=st;
  STATE.user.name=name||"";
  STATE.user.gender=gender||"";

  STATE.view.place=st;
  STATE.view.year=2051;
  STATE.view.scene="hook";

  setAgeNumbers();
  $("#stateNarrative").textContent = stateNarrative();
  buildPlaceSelect();
  renderSticky();

  location.hash="#story";
}

async function boot(){
  STATE.data=await (await fetch("./data.json")).json();
  setYearTicks();
  populateStateSelect();

  $("#userForm").addEventListener("submit", onFormSubmit);

  $("#yearSlider").addEventListener("input",(e)=>{
    const idx=Number(e.target.value);
    STATE.view.year=YEARS[idx];
    renderSticky();
  });

  $("#metricSelect").addEventListener("change",renderExploreChart);
  $("#compareSelect").addEventListener("change",renderExploreChart);

  setupScrolly();
  buildPlaceSelect();
  renderSticky();
  renderExploreChart();
}
boot();
