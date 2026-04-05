import * as React from "react";
import { useState, useEffect, useRef } from "react";
import { Layout } from "@/components/layout";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer, Legend,
} from "recharts";
import { FlaskConical, ChevronDown, ChevronUp } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

// ── Colours ───────────────────────────────────────────────────────────────
const PALETTE = [
  "#2563eb","#16a34a","#dc2626","#d97706","#7c3aed",
  "#0891b2","#db2777","#65a30d","#ea580c","#6366f1",
];
const ROUTES = [
  "Oral (PO)","Sublingual (SL)","Intravenous (IV)","Intramuscular (IM)",
  "Subcutaneous (SQ)","Inhaled","Topical","Transdermal (patch)","Rectal (PR)",
  "Intranasal","Ophthalmic","Otic",
];
const FREQUENCIES = [
  "Once daily (QD)","Twice daily (BID)","Three times daily (TID)",
  "Four times daily (QID)","Every 6 hours (Q6H)","Every 8 hours (Q8H)",
  "Every 12 hours (Q12H)","Every other day (QOD)","Weekly",
  "Monthly","As needed (PRN)","Once (single dose)",
];

// ── Types ─────────────────────────────────────────────────────────────────
type Drug = {
  id:number; name:string; genericName:string; drugClass:string;
  maxDailyDoseMg:number; maxSingleDoseMg:number; unit:string;
};
type DoseEntry = {
  id:number; drugId:number; drugName:string; drugUnit:string;
  amountMg:number; percentOfMaxDaily:number; percentOfMaxSingle:number;
  route:string|null; frequency:string|null;
  dateStart:string|null; dateEnd:string|null;
  ongoing:boolean; takenAt:string; notes?:string;
};

// ── Helpers ───────────────────────────────────────────────────────────────
function todayStr() { return new Date().toISOString().slice(0,10); }

function parseD(s:string|null): Date|null {
  if (!s) return null;
  const d = new Date(s+"T00:00:00");
  return isNaN(d.getTime()) ? null : d;
}

function fmtShort(s:string|null) {
  const d = parseD(s);
  if (!d) return "—";
  return d.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"2-digit"});
}
function fmtFull(s:string|null) {
  const d = parseD(s);
  if (!d) return "—";
  return d.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"});
}

function pctColor(p:number){ return p>=100?"#dc2626":p>=75?"#d97706":"#16a34a"; }

// Build weekly timeline for a set of dose entries
function buildTimeline(doses:DoseEntry[]) {
  if (!doses.length) return { rows:[], names:[] };
  const today = new Date(); today.setHours(0,0,0,0);

  let minD = today, maxD = today;
  doses.forEach(d=>{
    const s = parseD(d.dateStart ?? d.takenAt.slice(0,10));
    const e = d.ongoing ? today : parseD(d.dateEnd);
    if (s && s<minD) minD=s;
    if (e && e>maxD) maxD=e;
  });

  const ticks:Date[]=[];
  const cur = new Date(minD);
  while (cur<=maxD){ ticks.push(new Date(cur)); cur.setDate(cur.getDate()+7); }
  if (!ticks.length || ticks[ticks.length-1]<maxD) ticks.push(new Date(maxD));

  const names=[...new Set(doses.map(d=>d.drugName))];

  const rows = ticks.map(tick=>{
    const row:Record<string,any>={
      date:tick.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"2-digit"}),
    };
    names.forEach(name=>{
      row[name]=null;
      const active=doses.filter(d=>{
        if (d.drugName!==name) return false;
        const s=parseD(d.dateStart??d.takenAt.slice(0,10));
        const e=d.ongoing?today:parseD(d.dateEnd);
        return s && tick>=s && tick<=(e??today);
      });
      if (active.length){
        active.sort((a,b)=>{
          const sa=parseD(a.dateStart??a.takenAt.slice(0,10))!.getTime();
          const sb=parseD(b.dateStart??b.takenAt.slice(0,10))!.getTime();
          return sb-sa;
        });
        row[name]=parseFloat(active[0].percentOfMaxDaily.toFixed(1));
      }
    });
    return row;
  });
  return {rows,names};
}

// ── Shared tooltip ────────────────────────────────────────────────────────
function ChartTip({active,payload,label}:any){
  if (!active||!payload?.length) return null;
  const items=payload.filter((p:any)=>p.value!=null);
  if (!items.length) return null;
  return (
    <div style={{background:"#fff",border:"1px solid #e2e8f0",borderRadius:10,
      padding:"10px 14px",fontSize:12,boxShadow:"0 4px 16px rgba(0,0,0,.10)",maxWidth:220}}>
      <div style={{fontWeight:700,color:"#334155",marginBottom:6,fontSize:11}}>{label}</div>
      {items.map((p:any)=>(
        <div key={p.name} style={{display:"flex",alignItems:"center",gap:6,marginBottom:3}}>
          <span style={{width:9,height:9,borderRadius:"50%",background:p.color,display:"inline-block",flexShrink:0}}/>
          <span style={{color:"#475569",flex:1}}>{p.name}</span>
          <span style={{fontWeight:700,color:pctColor(p.value)}}>{p.value.toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}

// ── Reusable timeline chart ───────────────────────────────────────────────
function TimelineChart({rows,names,colorMap,height=300}:{
  rows:Record<string,any>[];names:string[];colorMap:Record<string,string>;height?:number;
}){
  const interval=rows.length<=12?0:rows.length<=26?1:Math.floor(rows.length/10);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={rows} margin={{top:10,right:32,left:0,bottom:30}}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9"/>
        <XAxis dataKey="date" tick={{fontSize:10,fill:"#64748b"}}
          interval={interval} angle={-30} textAnchor="end" height={54}/>
        <YAxis unit="%" domain={[0,115]} width={54}
          tick={{fontSize:11,fill:"#64748b"}} tickFormatter={v=>`${v}%`}/>
        <Tooltip content={<ChartTip/>}/>
        <Legend wrapperStyle={{fontSize:12,paddingTop:6}}/>
        <ReferenceLine y={100} stroke="#dc2626" strokeDasharray="5 3" strokeWidth={1.5}
          label={{value:"FDA max",position:"insideTopRight",fontSize:11,fill:"#dc2626",dy:-4}}/>
        <ReferenceLine y={75} stroke="#d97706" strokeDasharray="4 3" strokeWidth={1}
          label={{value:"75%",position:"insideTopRight",fontSize:10,fill:"#d97706",dy:-4}}/>
        {names.map(n=>(
          <Line key={n} type="stepAfter" dataKey={n}
            stroke={colorMap[n]} strokeWidth={3}
            dot={false} activeDot={{r:6,strokeWidth:2,fill:"#fff",stroke:colorMap[n]}}
            connectNulls={false} isAnimationActive={false}/>
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

// ── Demo data ─────────────────────────────────────────────────────────────
function buildDemoTimeline(){
  const weeks:string[]=[];
  const cur=new Date("2026-01-05T00:00:00");
  const end=new Date("2026-06-29T00:00:00");
  while(cur<=end){
    weeks.push(cur.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"2-digit"}));
    cur.setDate(cur.getDate()+7);
  }
  const demoMeds=[
    {name:"Metformin",     schedule:[{from:0,to:3,pct:19.6},{from:4,to:7,pct:39.2},{from:8,to:999,pct:78.4}]},
    {name:"Lisinopril",    schedule:[{from:0,to:3,pct:12.5},{from:4,to:7,pct:25.0},{from:8,to:11,pct:50.0},{from:12,to:19,pct:100},{from:20,to:999,pct:null}]},
    {name:"Atorvastatin",  schedule:[{from:0,to:7,pct:25.0},{from:8,to:15,pct:50.0},{from:16,to:999,pct:100}]},
  ];
  const names=demoMeds.map(m=>m.name);
  const rows=weeks.map((date,i)=>{
    const row:Record<string,any>={date};
    demoMeds.forEach(m=>{
      const seg=m.schedule.find(s=>i>=s.from&&i<=s.to);
      row[m.name]=seg?.pct??null;
    });
    return row;
  });
  const colorMap:Record<string,string>={Metformin:"#2563eb",Lisinopril:"#dc2626",Atorvastatin:"#d97706"};
  return {rows,names,colorMap};
}

const DEMO_DRUGS=[
  {name:"Metformin",    dose:"2000mg",route:"Oral (PO)",freq:"BID",pct:78.4, max:"2550mg/day", start:"Jan '26",end:"Ongoing ●",color:"#2563eb"},
  {name:"Lisinopril",   dose:"40mg",  route:"Oral (PO)",freq:"QD", pct:100,  max:"40mg/day",   start:"Jan '26",end:"Jun '26",  color:"#dc2626"},
  {name:"Atorvastatin", dose:"80mg",  route:"Oral (PO)",freq:"QD", pct:100,  max:"80mg/day",   start:"Jan '26",end:"Ongoing ●",color:"#d97706"},
];

// ── Styles ────────────────────────────────────────────────────────────────
const card:React.CSSProperties={
  background:"#fff",border:"1px solid #e2e8f0",borderRadius:16,
  boxShadow:"0 1px 6px rgba(0,0,0,.06)",
};
const inp:React.CSSProperties={
  width:"100%",padding:"9px 12px",border:"1px solid #cbd5e1",borderRadius:8,
  fontSize:14,boxSizing:"border-box" as const,background:"#fff",outline:"none",color:"#1e293b",
};
const disInp:React.CSSProperties={...inp,background:"#f1f5f9",color:"#94a3b8",cursor:"not-allowed"};
const sel:React.CSSProperties={...inp,appearance:"none",cursor:"pointer"};
const lbl:React.CSSProperties={display:"block",fontSize:11,fontWeight:700,color:"#64748b",
  marginBottom:5,textTransform:"uppercase" as const,letterSpacing:"0.05em"};
const secLbl:React.CSSProperties={fontSize:11,fontWeight:800,color:"#94a3b8",
  textTransform:"uppercase" as const,letterSpacing:"0.08em",
  marginBottom:10,paddingBottom:6,borderBottom:"1px solid #f1f5f9"};

// ── Main Dashboard ────────────────────────────────────────────────────────
export function Dashboard(){
  const [drugs,setDrugs]=useState<Drug[]>([]);
  const [doses,setDoses]=useState<DoseEntry[]>([]);

  // form state
  const [search,setSearch]=useState("");
  const [showDrop,setShowDrop]=useState(false);
  const [selDrug,setSelDrug]=useState<Drug|null>(null);
  const [amount,setAmount]=useState("");
  const [route,setRoute]=useState("Oral (PO)");
  const [freq,setFreq]=useState("Once daily (QD)");
  const [dateStart,setDateStart]=useState(todayStr());
  const [ongoing,setOngoing]=useState(true);
  const [dateEnd,setDateEnd]=useState("");
  const [notes,setNotes]=useState("");
  const [saving,setSaving]=useState(false);
  const [msg,setMsg]=useState<{t:string;ok:boolean}|null>(null);
  const [showMore,setShowMore]=useState(false); // advanced fields
  const [showDemo,setShowDemo]=useState(true);

  const dropRef=useRef<HTMLDivElement>(null);

  useEffect(()=>{ fetchAll(); },[]);
  useEffect(()=>{
    const h=(e:MouseEvent)=>{
      if (dropRef.current&&!dropRef.current.contains(e.target as Node)) setShowDrop(false);
    };
    document.addEventListener("mousedown",h);
    return ()=>document.removeEventListener("mousedown",h);
  },[]);

  async function fetchAll(){
    const [dr,do_]=await Promise.all([
      fetch(`${BASE}/api/drugs`).then(r=>r.ok?r.json():[]),
      fetch(`${BASE}/api/doses`).then(r=>r.ok?r.json():[]),
    ]);
    setDrugs(dr); setDoses(do_);
  }

  const filtered=drugs.filter(d=>
    d.name.toLowerCase().includes(search.toLowerCase())||
    d.genericName.toLowerCase().includes(search.toLowerCase())||
    d.drugClass.toLowerCase().includes(search.toLowerCase())
  ).slice(0,10);

  function pickDrug(d:Drug){ setSelDrug(d); setSearch(d.name); setShowDrop(false); }
  function flash(t:string,ok:boolean){ setMsg({t,ok}); setTimeout(()=>setMsg(null),4000); }

  // Pre-fill form to add another order for same drug
  function prefillDrug(d:DoseEntry){
    const drug=drugs.find(g=>g.id===d.drugId);
    if (!drug) return;
    setSelDrug(drug); setSearch(drug.name);
    setAmount(""); setDateStart(todayStr()); setOngoing(true); setDateEnd(""); setNotes("");
    window.scrollTo({top:0,behavior:"smooth"});
  }

  async function handleSubmit(e:React.FormEvent){
    e.preventDefault();
    if (!selDrug){ flash("Select a medication.",false); return; }
    if (!amount||Number(amount)<=0){ flash("Enter a valid dose amount.",false); return; }
    if (!dateStart){ flash("Enter a start date.",false); return; }
    if (!ongoing&&!dateEnd){ flash("Enter an end date or mark as ongoing.",false); return; }
    if (!ongoing&&dateEnd&&dateEnd<dateStart){ flash("End date cannot be before start date.",false); return; }
    setSaving(true);
    try {
      const r=await fetch(`${BASE}/api/doses`,{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          drugId:selDrug.id, amountMg:Number(amount),
          route, frequency:freq, dateStart,
          ongoing, dateEnd:ongoing?null:dateEnd,
          notes:notes.trim()||undefined,
        }),
      });
      if (r.ok){
        const span=ongoing
          ? `${fmtFull(dateStart)} → ongoing`
          : `${fmtFull(dateStart)} → ${fmtFull(dateEnd)}`;
        flash(`✓ ${selDrug.name} ${amount}${selDrug.unit} added · ${span}`,true);
        setAmount(""); setNotes(""); setDateStart(todayStr());
        setOngoing(true); setDateEnd(""); setRoute("Oral (PO)"); setFreq("Once daily (QD)");
        await fetchAll();
      } else {
        const err=await r.json();
        flash(err.error??"Failed to save.",false);
      }
    } catch { flash("Network error.",false); }
    finally { setSaving(false); }
  }

  async function handleDelete(id:number){
    await fetch(`${BASE}/api/doses/${id}`,{method:"DELETE"});
    await fetchAll();
  }

  const {rows,names}=buildTimeline(doses);
  const colorMap:Record<string,string>={};
  names.forEach((n,i)=>{ colorMap[n]=PALETTE[i%PALETTE.length]; });

  const {rows:demoRows,names:demoNames,colorMap:demoCMap}=buildDemoTimeline();

  // Natural language summary text per dose entry
  function summaryLine(d:DoseEntry):string{
    const span=d.ongoing
      ? `${fmtFull(d.dateStart??d.takenAt.slice(0,10))} → ongoing`
      : `${fmtFull(d.dateStart??d.takenAt.slice(0,10))} → ${fmtFull(d.dateEnd)}`;
    const daysN=()=>{
      const s=parseD(d.dateStart??d.takenAt.slice(0,10));
      const e=d.ongoing?new Date():parseD(d.dateEnd);
      if (!s||!e) return "";
      const dy=Math.round((e.getTime()-s.getTime())/(86400000));
      return d.ongoing?` (${dy}+ days)`:` (${dy} days)`;
    };
    return `${d.amountMg} ${d.drugUnit}${d.route?` · ${d.route}`:""}${d.frequency?` · ${d.frequency}`:""} | ${span}${daysN()}`;
  }

  // Group doses by drug name for summary
  const byDrug:Record<string,DoseEntry[]>={};
  doses.forEach(d=>{ (byDrug[d.drugName]=byDrug[d.drugName]||[]).push(d); });
  Object.values(byDrug).forEach(arr=>arr.sort((a,b)=>{
    const da=parseD(a.dateStart??a.takenAt.slice(0,10))?.getTime()??0;
    const db=parseD(b.dateStart??b.takenAt.slice(0,10))?.getTime()??0;
    return db-da;
  }));

  return (
    <Layout>
      <div style={{maxWidth:980,margin:"0 auto",fontFamily:"system-ui, Arial, sans-serif"}}>

        {/* ══ Header ══════════════════════════════════════════════════════ */}
        <div style={{marginBottom:24}}>
          <h1 style={{fontSize:24,fontWeight:800,color:"#0f172a",margin:0}}>DoseGraph</h1>
          <p style={{fontSize:13,color:"#64748b",marginTop:4}}>
            Visualize medications as % of FDA max daily dose over calendar time.
          </p>
        </div>

        {/* ══ LIVE CHART SECTION ══════════════════════════════════════════ */}
        <div style={{...card,padding:"22px 24px",marginBottom:20}}>
          <div style={{marginBottom:14}}>
            <div style={{fontSize:11,fontWeight:800,color:"#94a3b8",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:2}}>
              Your Medications — Live
            </div>
            <h2 style={{fontSize:17,fontWeight:700,color:"#0f172a",margin:0}}>
              % of FDA Maximum Daily Dose over Time
            </h2>
            <p style={{fontSize:12,color:"#64748b",marginTop:2}}>
              Each line spans the full prescription timeframe · reference lines at 75% (caution) and 100% (FDA limit)
            </p>
          </div>

          {rows.length>0 ? (
            <TimelineChart rows={rows} names={names} colorMap={colorMap} height={300}/>
          ) : (
            <div style={{height:240,display:"flex",flexDirection:"column",alignItems:"center",
              justifyContent:"center",background:"#f8fafc",borderRadius:12,
              border:"2px dashed #e2e8f0",color:"#94a3b8",gap:8}}>
              <div style={{fontSize:32}}>📊</div>
              <div style={{fontSize:14,fontWeight:600}}>No medications logged yet</div>
              <div style={{fontSize:12}}>Add your first medication below to see the timeline chart</div>
            </div>
          )}
        </div>

        {/* ══ QUICK ADD FORM ══════════════════════════════════════════════ */}
        <div style={{...card,padding:"22px 24px",marginBottom:20}}>
          <div style={secLbl}>Add Medication Order</div>
          <form onSubmit={handleSubmit}>
            {/* Row 1: Drug + Dose */}
            <div style={{display:"grid",gridTemplateColumns:"2fr 1fr",gap:12,marginBottom:14}}>
              <div style={{position:"relative"}} ref={dropRef}>
                <label style={lbl}>Drug Name *</label>
                <input style={inp} placeholder="Search medication name, generic, or class…"
                  value={search} autoComplete="off"
                  onChange={e=>{ setSearch(e.target.value); setSelDrug(null); setShowDrop(true); }}
                  onFocus={()=>setShowDrop(true)}
                />
                {showDrop&&filtered.length>0&&(
                  <div style={{position:"absolute",top:"100%",left:0,right:0,zIndex:200,
                    background:"#fff",border:"1px solid #e2e8f0",borderRadius:8,marginTop:2,
                    boxShadow:"0 8px 24px rgba(0,0,0,.12)",maxHeight:240,overflowY:"auto"}}>
                    {filtered.map(d=>(
                      <button key={d.id} type="button" onClick={()=>pickDrug(d)}
                        style={{display:"block",width:"100%",textAlign:"left",padding:"9px 14px",
                          border:"none",background:"none",cursor:"pointer",borderBottom:"1px solid #f1f5f9"}}
                        onMouseEnter={e=>(e.currentTarget.style.background="#f8fafc")}
                        onMouseLeave={e=>(e.currentTarget.style.background="none")}
                      >
                        <div style={{fontWeight:600,fontSize:13,color:"#1e293b"}}>{d.name}</div>
                        <div style={{fontSize:11,color:"#64748b"}}>{d.genericName} · {d.drugClass} · max {d.maxDailyDoseMg}{d.unit}/day</div>
                      </button>
                    ))}
                  </div>
                )}
                {selDrug&&(
                  <div style={{marginTop:4,fontSize:12,color:"#16a34a",fontWeight:600}}>
                    ✓ {selDrug.genericName} — max {selDrug.maxDailyDoseMg}{selDrug.unit}/day
                  </div>
                )}
              </div>
              <div>
                <label style={lbl}>Dose ({selDrug?.unit??"mg"}) *</label>
                <input style={inp} type="number" step="0.01" min="0"
                  placeholder={selDrug?`e.g. ${selDrug.maxSingleDoseMg}`:"Amount"}
                  value={amount} onChange={e=>setAmount(e.target.value)}
                />
                {selDrug&&amount&&Number(amount)>0&&(
                  <div style={{marginTop:4,fontSize:12,fontWeight:700,
                    color:pctColor((Number(amount)/selDrug.maxDailyDoseMg)*100)}}>
                    {((Number(amount)/selDrug.maxDailyDoseMg)*100).toFixed(1)}% of daily max
                  </div>
                )}
              </div>
            </div>

            {/* Row 2: Timeframe */}
            <div style={{background:ongoing?"#f0fdf4":"#fffbeb",
              border:`1px solid ${ongoing?"#86efac":"#fde68a"}`,
              borderRadius:10,padding:"14px 16px",marginBottom:14}}>
              <div style={{display:"grid",gridTemplateColumns:"auto 1fr 1fr",gap:14,alignItems:"start"}}>
                <div>
                  <label style={{...lbl,color:ongoing?"#15803d":"#92400e"}}>Status</label>
                  <button type="button"
                    onClick={()=>{ setOngoing(!ongoing); if (!ongoing) setDateEnd(""); }}
                    style={{padding:"8px 16px",borderRadius:24,border:"none",cursor:"pointer",
                      fontWeight:700,fontSize:13,whiteSpace:"nowrap" as const,
                      background:ongoing?"#16a34a":"#e2e8f0",
                      color:ongoing?"#fff":"#64748b",
                      boxShadow:ongoing?"0 2px 8px rgba(22,163,74,.25)":"none"}}>
                    {ongoing?"● Active / Ongoing":"○ Discontinued"}
                  </button>
                </div>
                <div>
                  <label style={lbl}>Start Date *</label>
                  <input style={inp} type="date" value={dateStart} onChange={e=>setDateStart(e.target.value)}/>
                </div>
                <div>
                  <label style={{...lbl,color:ongoing?"#94a3b8":"#92400e"}}>
                    End Date{ongoing?"":" *"}
                  </label>
                  <input style={ongoing?disInp:inp} type="date" disabled={ongoing}
                    min={dateStart} value={dateEnd} onChange={e=>setDateEnd(e.target.value)}/>
                </div>
              </div>
              {/* Live timeframe preview */}
              {dateStart&&(
                <div style={{marginTop:12,padding:"9px 14px",background:"#fff",
                  border:`1px solid ${ongoing?"#86efac":"#fde68a"}`,borderRadius:8,
                  fontSize:13,fontWeight:600,color:ongoing?"#15803d":"#92400e",
                  display:"flex",alignItems:"center",gap:8}}>
                  <span>📅</span>
                  <span>
                    {fmtFull(dateStart)}
                    <span style={{margin:"0 8px",color:"#94a3b8"}}>→</span>
                    {ongoing
                      ? <span style={{color:"#16a34a"}}>Ongoing ●</span>
                      : dateEnd
                        ? <span>{fmtFull(dateEnd)}</span>
                        : <span style={{color:"#d97706"}}>end date required</span>
                    }
                  </span>
                  {dateStart&&dateEnd&&!ongoing&&(
                    <span style={{marginLeft:"auto",fontSize:11,color:"#64748b",fontWeight:500}}>
                      {Math.round((new Date(dateEnd).getTime()-new Date(dateStart).getTime())/86400000)} days
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Optional advanced fields */}
            <button type="button"
              onClick={()=>setShowMore(m=>!m)}
              style={{display:"flex",alignItems:"center",gap:4,background:"none",border:"none",
                cursor:"pointer",fontSize:12,fontWeight:600,color:"#64748b",marginBottom:showMore?12:20,padding:0}}>
              {showMore?<ChevronUp size={14}/>:<ChevronDown size={14}/>}
              {showMore?"Hide":"Show"} route, frequency &amp; notes
            </button>
            {showMore&&(
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12,marginBottom:16}}>
                <div>
                  <label style={lbl}>Route</label>
                  <div style={{position:"relative"}}>
                    <select style={sel} value={route} onChange={e=>setRoute(e.target.value)}>
                      {ROUTES.map(r=><option key={r}>{r}</option>)}
                    </select>
                    <span style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",pointerEvents:"none",color:"#64748b",fontSize:12}}>▼</span>
                  </div>
                </div>
                <div>
                  <label style={lbl}>Frequency</label>
                  <div style={{position:"relative"}}>
                    <select style={sel} value={freq} onChange={e=>setFreq(e.target.value)}>
                      {FREQUENCIES.map(f=><option key={f}>{f}</option>)}
                    </select>
                    <span style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",pointerEvents:"none",color:"#64748b",fontSize:12}}>▼</span>
                  </div>
                </div>
                <div>
                  <label style={lbl}>Clinical Notes</label>
                  <input style={inp} placeholder="e.g. take with food…"
                    value={notes} onChange={e=>setNotes(e.target.value)}/>
                </div>
              </div>
            )}

            <div style={{display:"flex",alignItems:"center",gap:14}}>
              <button type="submit" disabled={saving}
                style={{padding:"10px 28px",borderRadius:8,border:"none",
                  background:"#2563eb",color:"#fff",fontWeight:700,fontSize:14,
                  cursor:saving?"not-allowed":"pointer",opacity:saving?0.7:1}}>
                {saving?"Saving…":"+ Add to Chart"}
              </button>
              {msg&&(
                <div style={{padding:"8px 16px",borderRadius:20,fontSize:13,fontWeight:600,
                  background:msg.ok?"#dcfce7":"#fee2e2",
                  color:msg.ok?"#15803d":"#dc2626",
                  border:`1px solid ${msg.ok?"#86efac":"#fca5a5"}`}}>
                  {msg.t}
                </div>
              )}
            </div>
          </form>
        </div>

        {/* ══ MEDICATION SUMMARY ══════════════════════════════════════════ */}
        {Object.keys(byDrug).length>0&&(
          <div style={{...card,padding:"20px 24px",marginBottom:28}}>
            <div style={{...secLbl,marginBottom:14}}>Current Medication List</div>
            {Object.entries(byDrug).map(([drugName,entries])=>{
              const c=colorMap[drugName]??PALETTE[0];
              const active=entries.find(e=>e.ongoing);
              return (
                <div key={drugName} style={{
                  borderLeft:`4px solid ${c}`,paddingLeft:14,marginBottom:18,
                }}>
                  {/* Drug header */}
                  <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:6}}>
                    <span style={{fontWeight:800,fontSize:15,color:"#0f172a"}}>{drugName}</span>
                    {active&&(
                      <span style={{background:"#dcfce7",color:"#15803d",border:"1px solid #86efac",
                        borderRadius:20,padding:"2px 10px",fontSize:11,fontWeight:700}}>● Ongoing</span>
                    )}
                    <button onClick={()=>prefillDrug(entries[0])}
                      style={{marginLeft:"auto",background:"#eff6ff",color:"#2563eb",
                        border:"1px solid #bfdbfe",borderRadius:20,padding:"3px 12px",
                        fontSize:11,fontWeight:700,cursor:"pointer"}}>
                      + New order for this drug
                    </button>
                  </div>
                  {/* One bullet per order */}
                  <ul style={{margin:0,paddingLeft:16,listStyle:"disc"}}>
                    {entries.map(e=>(
                      <li key={e.id} style={{fontSize:13,color:"#334155",marginBottom:4,lineHeight:1.5}}>
                        <span style={{fontWeight:600}}>{e.amountMg}{e.drugUnit}</span>
                        {e.route&&<span style={{color:"#64748b"}}> · {e.route}</span>}
                        {e.frequency&&<span style={{color:"#64748b"}}> · {e.frequency}</span>}
                        <span style={{color:"#94a3b8"}}> | </span>
                        <span>{fmtShort(e.dateStart??e.takenAt.slice(0,10))}</span>
                        <span style={{color:"#94a3b8",margin:"0 4px"}}>→</span>
                        {e.ongoing
                          ? <span style={{color:"#16a34a",fontWeight:700}}>ongoing</span>
                          : <span>{fmtShort(e.dateEnd)}</span>
                        }
                        <span style={{marginLeft:10,fontWeight:700,
                          color:pctColor(e.percentOfMaxDaily)}}>
                          ({e.percentOfMaxDaily.toFixed(1)}% of max)
                        </span>
                        {e.percentOfMaxDaily>=100&&(
                          <span style={{marginLeft:6,fontSize:11,color:"#dc2626",fontWeight:700}}>⚠ AT LIMIT</span>
                        )}
                        {e.notes&&<span style={{marginLeft:8,fontSize:11,color:"#94a3b8",fontStyle:"italic"}}>— {e.notes}</span>}
                        <button onClick={()=>handleDelete(e.id)}
                          style={{marginLeft:10,background:"none",border:"none",cursor:"pointer",
                            color:"#ef4444",fontSize:13,padding:"0 4px",borderRadius:4,verticalAlign:"middle"}}>
                          ✕
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}

        {/* ══ HYPOTHETICAL DEMO SECTION ═══════════════════════════════════ */}
        <div style={{...card,overflow:"hidden",marginBottom:32}}>
          {/* Collapsible header */}
          <button type="button"
            onClick={()=>setShowDemo(d=>!d)}
            style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",
              padding:"18px 24px",background:"linear-gradient(135deg,#f0f9ff 0%,#e0f2fe 100%)",
              border:"none",cursor:"pointer",borderBottom:showDemo?"1px solid #bae6fd":"none"}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <FlaskConical size={18} color="#0284c7"/>
              <div style={{textAlign:"left" as const}}>
                <div style={{fontSize:11,fontWeight:800,color:"#0284c7",textTransform:"uppercase",letterSpacing:"0.07em"}}>
                  Hypothetical Demo — same chart layout
                </div>
                <div style={{fontSize:15,fontWeight:700,color:"#0c4a6e"}}>
                  Patient A: T2DM + Hypertension + Hyperlipidemia · 6-month titration
                </div>
              </div>
            </div>
            <span style={{color:"#0284c7",display:"flex",alignItems:"center"}}>
              {showDemo?<ChevronUp size={20}/>:<ChevronDown size={20}/>}
            </span>
          </button>

          {showDemo&&(
            <div style={{padding:"20px 24px"}}>
              <p style={{fontSize:12,color:"#64748b",marginBottom:16}}>
                Illustrative dose titration — same Y-axis (% FDA max daily dose), same X-axis (calendar weeks).
                Metformin (blue) titrated to 78.4%, Lisinopril (red) reached 100% then discontinued,
                Atorvastatin (amber) titrated to 100%.
              </p>

              {/* Demo chart — identical layout to live chart */}
              <TimelineChart rows={demoRows} names={demoNames} colorMap={demoCMap} height={280}/>

              {/* Demo drug cards */}
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12,marginTop:16}}>
                {DEMO_DRUGS.map(d=>(
                  <div key={d.name} style={{
                    background:"#fff",border:`1px solid ${d.pct>=100?"#fca5a5":"#e2e8f0"}`,
                    borderLeft:`4px solid ${d.color}`,borderRadius:10,padding:"12px 14px",
                  }}>
                    <div style={{fontWeight:700,fontSize:14,color:"#0f172a",marginBottom:2}}>{d.name}</div>
                    <div style={{fontSize:12,color:"#64748b",marginBottom:6}}>
                      {d.dose} · {d.route} · {d.freq}
                    </div>
                    <div style={{fontSize:11,color:"#94a3b8",marginBottom:4}}>
                      {d.start} → {d.end}
                    </div>
                    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                      <span style={{fontSize:11,color:"#94a3b8"}}>Max: {d.max}</span>
                      <span style={{fontWeight:800,fontSize:16,color:pctColor(d.pct)}}>{d.pct.toFixed(1)}%</span>
                    </div>
                    <div style={{marginTop:6,height:6,background:"#f1f5f9",borderRadius:4,overflow:"hidden"}}>
                      <div style={{height:"100%",borderRadius:4,
                        width:`${Math.min(d.pct,100)}%`,background:pctColor(d.pct)}}/>
                    </div>
                    {d.pct>=100&&(
                      <div style={{fontSize:11,color:"#dc2626",fontWeight:700,marginTop:5}}>⚠ At FDA maximum</div>
                    )}
                  </div>
                ))}
              </div>
              <p style={{fontSize:11,color:"#94a3b8",marginTop:14,textAlign:"center" as const}}>
                Illustrative only — not real patient data.
              </p>
            </div>
          )}
        </div>

      </div>
    </Layout>
  );
}
