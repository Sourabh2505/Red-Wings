// A self-contained, vector PDF layout. All streams use normalized ASCII so
// byte offsets are exact. Structured rows keep numeric columns and references intact.
const W=595.28,H=841.89,M=38,CONTENT=W-M*2;
const C={ink:"#29242d",muted:"#635b68",soft:"#8c7e87",red:"#a82142",redDark:"#78152f",rose:"#f9edf1",white:"#ffffff",border:"#e6dce2",stripe:"#faf7f9",green:"#16755b",greenBg:"#e8f5ef",amber:"#926015",amberBg:"#fdf1da",blue:"#315e9d",blueBg:"#eaf0fb",gray:"#625b68",grayBg:"#f1eef2"};
const ascii=v=>String(v??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[–—]/g,"-").replace(/[^\x20-\x7e]/g,"?");
const esc=v=>ascii(v).replace(/([\\()])/g,"\\$1");
const rgb=hex=>[1,3,5].map(i=>(parseInt(hex.slice(i,i+2),16)/255).toFixed(3)).join(" ");
const f=n=>Number(n).toFixed(2);
const fmt=n=>Number(n||0).toLocaleString("en-IN");
const date=v=>{const d=new Date(v);return Number.isFinite(+d)?d.toISOString().slice(0,10):"-"};
const roleName=r=>({organisation:"Blood centre",hospital:"Hospital",donar:"Donor",admin:"Administrator"}[r]||r||"Workspace");
const direction=v=>v==="in"?"Received":v==="out"?"Issued":v||"-";
const titleCase=s=>ascii(s||"-").replace(/^./,m=>m.toUpperCase());
function width(s,size,font="F1"){
 if(font==="F3")return ascii(s).length*size*.6;
 // Conservative approximation for Helvetica, used only for sizing and alignment.
 return [...ascii(s)].reduce((a,c)=>a+("ilI.,:;!|' ".includes(c)?.28:"MW@%".includes(c)?.88:/[A-Z]/.test(c)?.69:.56),0)*size;
}
function fit(s,max,size,font="F1"){
 const a=ascii(s);if(width(a,size,font)<=max)return a;
 let t=a;while(t.length&&width(t+"...",size,font)>max)t=t.slice(0,-1);
 return t+"...";
}
function wrap(s,max,size,font="F1"){
 const text=ascii(s), words=text.split(/\s+/), lines=[];let line="";
 for(const word of words){if(width(word,size,font)>max){if(line){lines.push(line);line=""}let chunk="";for(const c of word){if(width(chunk+c,size,font)>max){lines.push(chunk);chunk=""}chunk+=c}line=chunk;continue;}const next=line?line+" "+word:word;if(width(next,size,font)>max){lines.push(line);line=word}else line=next}
 if(line)lines.push(line);return lines.length?lines:["-"];
}
function pageCanvas(){
 const commands=[];
 const rect=(x,y,w,h,fill,stroke)=>{if(fill)commands.push(rgb(fill)+" rg");if(stroke)commands.push(rgb(stroke)+" RG 0.6 w");commands.push([f(x),f(H-y-h),f(w),f(h),"re",fill&&stroke?"B":fill?"f":"S"].join(" "))};
 const line=(x1,y1,x2,y2,color=C.border)=>commands.push(rgb(color)+" RG 0.6 w "+[f(x1),f(H-y1),"m",f(x2),f(H-y2),"l S"].join(" "));
 const text=(x,y,value,size=10,color=C.ink,font="F1",align="left")=>{
  const v=ascii(value),x0=align==="right"?x-width(v,size,font):align==="center"?x-width(v,size,font)/2:x;
  commands.push(rgb(color)+" rg BT /"+font+" "+f(size)+" Tf 1 0 0 1 "+f(x0)+" "+f(H-y)+" Tm ("+esc(v)+") Tj ET");
 };
 return {commands,rect,line,text};
}
function statusColors(value){
 const v=String(value).toLowerCase();
 if(["approved","received","available"].includes(v))return [C.greenBg,C.green];
 if(["pending","low"].includes(v))return [C.amberBg,C.amber];
 if(["dispatched"].includes(v))return [C.blueBg,C.blue];
 if(["declined","cancelled"].includes(v))return [C.rose,C.redDark];
 return [C.grayBg,C.gray];
}
export function buildReportPdf(report){
 const {workspace="Workspace",role="",period="All loaded records",generatedAt=new Date().toISOString(),movements=[],requests=[]}=report||{};
 const incoming=movements.filter(r=>r.inventoryType==="in").reduce((s,r)=>s+Number(r.quantity||0),0);
 const outgoing=movements.filter(r=>r.inventoryType==="out").reduce((s,r)=>s+Number(r.quantity||0),0);
 const pages=[];let p,y;
 function newPage(first=false){
  p=pageCanvas();pages.push(p);const {rect,text,line}=p;
  rect(0,0,W,6,C.red);rect(M,25,37,37,C.red);
  // Small monogram; high-contrast type and one consistent brand accent.
  text(M+18.5,48,"RW",13,C.white,"F2","center");
  text(M+49,38,"RED WINGS",12,C.redDark,"F2");
  text(M+49,54,"BLOOD BANK WORKSPACE",8,C.muted);
  text(W-M,37,"WORKSPACE REPORT",9,C.muted,"F2","right");
  text(W-M,53,fit(period,175,9),9,C.muted,"F1","right");
  line(M,73,W-M,73);y=88;
  if(first){
   text(M,y+15,"Workspace activity report",24,C.ink,"F2");y+=29;
   const workspaceLines=wrap(workspace,CONTENT,12,"F2").slice(0,3);
   workspaceLines.forEach((v,i)=>text(M,y+i*15,v,12,C.ink,"F2"));y+=workspaceLines.length*15+4;
   text(M,y,roleName(role)+"  |  "+period,10,C.muted);
   const generated=date(generatedAt)+"  "+(Number.isFinite(+new Date(generatedAt))?new Date(generatedAt).toISOString().slice(11,16):"")+" UTC";
   y+=15;text(M,y,"Generated: "+generated,9,C.muted);y+=15;
   rect(M,y,CONTENT,22,C.rose);text(M+9,y+14,"FICTIONAL DATA  /  NOT FOR CLINICAL USE",8.5,C.redDark,"F2");y+=30;
   const cards=[["TRANSACTIONS",fmt(movements.length),"count"],["INCOMING",fmt(incoming),"mL"],["OUTGOING",fmt(outgoing),"mL"],["REQUESTS",fmt(requests.length),"count"]];
   const gap=8,cw=(CONTENT-3*gap)/4;
   cards.forEach(([label,value,unit],i)=>{
    const x=M+i*(cw+gap);rect(x,y,cw,55,i===0?C.rose:C.stripe,C.border);
    text(x+10,y+17,label,8,C.muted,"F2");text(x+10,y+36,fit(value,cw-20,20,"F2"),20,C.ink,"F2");
    text(x+10,y+48,unit,8,C.muted);
   });y+=65;
  }else{
   text(M,y,fit(workspace,CONTENT-15,10,"F2"),10,C.ink,"F2");
   y+=18;
  }
 }
 const bottom=H-65;
 const cols=[{label:"DATE (UTC)",w:88},{label:"GROUP",w:57},{label:"MOVEMENT",w:97},{label:"VOLUME (mL)",w:92,align:"right"},{label:"REFERENCE",w:CONTENT-334,font:"F3"}];
 const reqCols=[{label:"DATE (UTC)",w:88},{label:"GROUP",w:57},{label:"STATUS",w:97},{label:"VOLUME (mL)",w:92,align:"right"},{label:"REFERENCE",w:CONTENT-334,font:"F3"}];
 function sectionHeader(title,sub,columns,continued){
  if(y+100>bottom)newPage();
  p.text(M,y+13,title+(continued?" (continued)":""),14,C.ink,"F2");y+=22;
  p.text(M,y+8,sub,9,C.muted);y+=19;
  p.rect(M,y,CONTENT,24,C.redDark);
  let x=M;columns.forEach(c=>{p.text(c.align==="right"?x+c.w-9:x+9,y+16,c.label,8,C.white,"F2",c.align);x+=c.w});
  y+=24;
 }
 function table(title,sub,columns,rows,kind){
  sectionHeader(title,sub,columns,false);
  if(!rows.length){p.rect(M,y,CONTENT,33,C.stripe,C.border);p.text(M+10,y+20,"No matching records for the selected period.",9,C.muted);y+=43;return;}
  rows.forEach((r,i)=>{
   const rh=20;
   if(y+rh>bottom){newPage();sectionHeader(title,sub,columns,true);}
   p.rect(M,y,CONTENT,rh,i%2?C.stripe:C.white);
   const value=kind==="movement"?direction(r.inventoryType):titleCase(r.status);
   const vals=[date(r.createdAt),r.bloodGroup||"-",value,fmt(r.quantity),r._id||"-"];
   let x=M;
   columns.forEach((c,j)=>{
    const v=vals[j];
    if(j===2){
      const colors=kind==="movement"?(r.inventoryType==="in"?[C.greenBg,C.green]:[C.rose,C.redDark]):statusColors(v);
      const tw=Math.min(c.w-17,width(v,8,"F2")+13);
      p.rect(x+8,y+3,tw,14,colors[0]);p.text(x+14,y+14,fit(v,tw-12,8,"F2"),8,colors[1],"F2");
    }else{
      const font=c.font||(j===1||j===3?"F2":"F1");
      const size=j===4?8.5:9;
      p.text(c.align==="right"?x+c.w-9:x+9,y+13.7,fit(v,c.w-18,size,font),size,j===4?C.muted:C.ink,font,c.align);
    }
    x+=c.w;
   });
   p.line(M,y+rh,W-M,y+rh);y+=rh;
  });
  y+=15;
 }
 newPage(true);
 table("Inventory movements",movements.length+" recorded movements in selected period",cols,movements,"movement");
 table("Blood requests",requests.length+" recorded requests in selected period",reqCols,requests,"request");
 // Footer on every page, after total page count is known.
 pages.forEach((pg,i)=>{
  pg.line(M,H-46,W-M,H-46);
  pg.text(M,H-32,"Report scope: up to 500 loaded movements and 200 loaded requests.",8,C.muted);
  pg.text(M,H-20,"Fictional portfolio data. Not a certified clinical report.",8,C.muted);
  pg.text(W-M,H-20,"Page "+(i+1)+" / "+pages.length,8,C.muted,"F2","right");
 });
 const objects=["<< /Type /Catalog /Pages 2 0 R >>","","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>","<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>"];
 const kids=[];
 pages.forEach(pg=>{
  const pageId=objects.length+1,streamId=pageId+1;kids.push(pageId+" 0 R");
  const stream=pg.commands.join("\n");
  objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents "+streamId+" 0 R >>");
  objects.push("<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream");
 });
 objects[1]="<< /Type /Pages /Kids ["+kids.join(" ")+"] /Count "+pages.length+" >>";
 let pdf="%PDF-1.4\n";const offsets=[0];
 objects.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=(i+1)+" 0 obj\n"+obj+"\nendobj\n"});
 const start=pdf.length;pdf+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n";
 offsets.slice(1).forEach(o=>{pdf+=String(o).padStart(10,"0")+" 00000 n \n"});
 return pdf+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF\n";
}
export function downloadReport(report){
 const blob=new Blob([buildReportPdf(report)],{type:"application/pdf"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="red-wings-workspace-report.pdf";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
