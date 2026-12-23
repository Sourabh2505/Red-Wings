// Small self-contained ASCII report renderer. Offsets are exact byte offsets
// because all embedded text is normalized to the PDF's standard character set.
const clean=v=>String(v??"").normalize("NFKD").replace(/[^\x20-\x7e]/g,"?").replace(/([\\()])/g,"\\$1");
export function buildReportPdf(title,lines){
 const pages=[];
 for(let i=0;i<Math.max(1,lines.length);i+=36)pages.push(lines.slice(i,i+36));
 const objects=["<< /Type /Catalog /Pages 2 0 R >>","", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
 const kids=[];
 pages.forEach((page,i)=>{
   const pageId=objects.length+1,streamId=pageId+1;kids.push(pageId+" 0 R");
   const text=["0.67 0.14 0.25 rg","0 759 612 33 re f","1 1 1 rg","BT /F1 19 Tf 44 770 Td ("+clean("RED WINGS | "+title)+") Tj ET","0.17 0.14 0.17 rg","BT /F1 10 Tf 44 735 Td (Fictional portfolio data - not for clinical use) Tj ET"];
   page.forEach((line,j)=>text.push("BT /F1 10 Tf 44 "+(708-j*17)+" Td ("+clean(String(line).slice(0,94))+") Tj ET"));
   text.push("BT /F1 9 Tf 44 48 Td (Generated report - "+(i+1)+" / "+pages.length+") Tj ET");
   const stream=text.join("\n");
   objects.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents "+streamId+" 0 R >>");
   objects.push("<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream");
 });
 objects[1]="<< /Type /Pages /Kids ["+kids.join(" ")+"] /Count "+pages.length+" >>";
 let pdf="%PDF-1.4\n";const offsets=[0];
 objects.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=(i+1)+" 0 obj\n"+obj+"\nendobj\n"});
 const start=pdf.length;pdf+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n";
 offsets.slice(1).forEach(o=>{pdf+=String(o).padStart(10,"0")+" 00000 n \n"});
 return pdf+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF\n";
}
export function downloadReport(title,lines){
 const blob=new Blob([buildReportPdf(title,lines)],{type:"application/pdf"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="red-wings-workspace-report.pdf";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
