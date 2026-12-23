import React,{useCallback,useEffect,useState} from "react";
import {FiBell,FiDownload,FiFileText,FiMoon,FiSun,FiX} from "react-icons/fi";
import API from "./services/API";
import {downloadReport} from "./reportPdf";
const label={ "movement.received":"Donation recorded","movement.issued":"Inventory issued","request.created":"Request submitted","request.approved":"Request approved","request.declined":"Request declined","request.cancelled":"Request cancelled","request.dispatched":"Dispatch recorded","request.received":"Receipt acknowledged"};
const fmt=n=>Number(n||0).toLocaleString("en-IN");
const name=u=>u?.organisationName||u?.hospitalName||u?.name||"Workspace";
const date=d=>d?new Date(d).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):"—";
export function ThemeToggle(){
 const [dark,setDark]=useState(()=>localStorage.getItem("rw-theme")==="dark");
 useEffect(()=>{document.documentElement.dataset.rwTheme=dark?"dark":"light";localStorage.setItem("rw-theme",dark?"dark":"light")},[dark]);
 return <button className="rw-icon-btn" title={dark?"Light mode":"Dark mode"} aria-label={dark?"Light mode":"Dark mode"} onClick={()=>setDark(v=>!v)}>{dark?<FiSun/>:<FiMoon/>}</button>
}
export function ActivityAlerts({user,go}){
 const key="rw-seen-"+user._id;
 const [events,setEvents]=useState([]),[open,setOpen]=useState(false),[seen,setSeen]=useState(()=>sessionStorage.getItem(key)||""),[unavailable,setUnavailable]=useState(false);
 const refresh=useCallback(async()=>{if(document.visibilityState==="hidden")return;try{const r=await API.get("/modules/updates");setEvents(r.data.events||[]);setUnavailable(false)}catch{setUnavailable(true)}},[]);
 useEffect(()=>{refresh();const timer=setInterval(refresh,45000);return()=>clearInterval(timer)},[refresh]);
 const latest=events[0]?.createdAt||"";
 const count=events.filter(e=>!seen||e.createdAt>seen).length;
 function mark(){setSeen(latest);sessionStorage.setItem(key,latest)}
 return <div className="rw-alert-wrap"><button aria-label={"Activity alerts"+(count?" ("+count+" unread)":"")} className="rw-icon-btn rw-bell" onClick={()=>{setOpen(!open);if(!open)refresh()}}><FiBell/>{count>0&&<b>{Math.min(20,count)}</b>}</button>{open&&<div className="rw-alert-panel"><header><div><strong>Activity alerts</strong><small>Updates every 45 seconds while open in your browser</small></div><button className="rw-icon-btn" onClick={()=>setOpen(false)} aria-label="Close alerts"><FiX/></button></header>{unavailable&&<p className="rw-note">Updates unavailable. Try refreshing.</p>}{events.length?events.map(e=><button key={e._id} className="rw-alert-row" onClick={()=>{mark();setOpen(false);go(e.event.startsWith("request")&&user.role!=="donar"?"requests":"audit")}}><i className={seen&&e.createdAt<=seen?"read":""}/><span><strong>{label[e.event]||e.event}</strong><small>{e.bloodGroup} · {fmt(e.quantity)} mL · {date(e.createdAt)}</small></span></button>):<p className="rw-module-empty">No recorded alerts yet.</p>}<footer><button className="rw-text-btn" onClick={mark}>Mark all read</button><button className="rw-text-btn" onClick={refresh}>Refresh</button></footer></div>}</div>
}
export function ReportsPage({user,data}){
 const [period,setPeriod]=useState("30");
 const cutoff=period==="all"?0:Date.now()-Number(period)*86400000;
 const rows=(data.records||[]).filter(r=>+new Date(r.createdAt)>=cutoff);
 const reqs=(data.requests||[]).filter(r=>+new Date(r.createdAt)>=cutoff);
 const incoming=rows.filter(r=>r.inventoryType==="in").reduce((s,r)=>s+r.quantity,0),outgoing=rows.filter(r=>r.inventoryType==="out").reduce((s,r)=>s+r.quantity,0);
 const summary=["Workspace: "+name(user),"Role: "+user.role,"Generated: "+new Date().toISOString(),"Period: "+(period==="all"?"All loaded records":"Last "+period+" days"),"Report covers loaded records (up to 500 movements and 200 requests).","", "SUMMARY","Transactions: "+rows.length+"   Incoming: "+incoming+" mL   Outgoing: "+outgoing+" mL","Requests: "+reqs.length,"", "MOVEMENT DETAILS (date | group | direction | volume | reference)",...rows.map(r=>[new Date(r.createdAt).toISOString().slice(0,10),r.bloodGroup,r.inventoryType,r.quantity+" mL",r._id].join(" | ")),"", "REQUEST DETAILS (date | group | volume | status | reference)",...reqs.map(r=>[new Date(r.createdAt).toISOString().slice(0,10),r.bloodGroup,r.quantity+" mL",r.status,r._id].join(" | "))];
 return <section className="rw-panel"><header className="rw-panel-head"><div><h2>Workspace PDF report</h2><p>Download a timestamped report of loaded fictional movements and requests.</p></div><button className="rw-btn rw-primary" onClick={()=>downloadReport("Workspace report",summary)}><FiDownload/> Download PDF</button></header><div className="rw-toolbar"><label>Reporting period <select aria-label="Reporting period" value={period} onChange={e=>setPeriod(e.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="all">All loaded records</option></select></label></div><div className="rw-report-preview"><FiFileText/><h3>{name(user)}</h3><p>{period==="all"?"All loaded records":"Last "+period+" days"} · fictional portfolio report</p><div className="rw-report-grid">{[["Transactions",rows.length],["Incoming",fmt(incoming)+" mL"],["Outgoing",fmt(outgoing)+" mL"],["Requests",reqs.length]].map(([l,v])=><div key={l}><small>{l}</small><strong>{v}</strong></div>)}</div><small>Exports reflect loaded records only. Not a certified clinical report.</small></div></section>
}
