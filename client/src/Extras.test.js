import React from "react";
import {render,screen,fireEvent} from "@testing-library/react";
import {ThemeToggle,ReportsPage} from "./Extras";
import {buildReportPdf} from "./reportPdf";
jest.mock("./services/API",()=>({__esModule:true,default:{get:jest.fn()}}));
test("theme toggle persists preference",()=>{
 localStorage.clear();render(<ThemeToggle/>);
 fireEvent.click(screen.getByRole("button",{name:"Dark mode"}));
 expect(localStorage.getItem("rw-theme")).toBe("dark");
 expect(document.documentElement.dataset.rwTheme).toBe("dark");
 fireEvent.click(screen.getByRole("button",{name:"Light mode"}));
});
test("PDF renderer creates paginated tables, repeated headers and valid xref",()=>{
 const movements=Array.from({length:75},(_,i)=>({_id:String(i).padStart(24,"0"),createdAt:"2026-12-22",inventoryType:i%2?"in":"out",bloodGroup:"O+",quantity:250}));
 const pdf=buildReportPdf({workspace:"Red Wings Demo",role:"organisation",period:"Last 30 days",movements,requests:[{_id:"request-reference",createdAt:"2026-12-23",bloodGroup:"A+",quantity:400,status:"pending"}]});
 expect(pdf.startsWith("%PDF-1.4")).toBe(true);
 expect(pdf).toContain(String.raw`Inventory movements \(continued\)`);
 expect(pdf).toContain("Blood requests");
 expect(pdf).toContain("000000000000000000000074");
 expect(pdf.split(String.raw`DATE \(UTC\)`).length).toBeGreaterThan(3);
 expect(pdf.endsWith("%%EOF\n")).toBe(true);
 const pos=Number(pdf.match(/startxref\n(\d+)/)[1]);expect(pdf.slice(pos,pos+4)).toBe("xref");
});
test("PDF empty report includes explicit empty-table message",()=>{
 const pdf=buildReportPdf({workspace:"Empty demo",movements:[],requests:[]});
 expect(pdf).toContain("No matching records for the selected period.");
 expect(pdf).toContain("/Count 1");
});
test("report preview includes loaded totals",()=>{
 render(<ReportsPage user={{role:"organisation",organisationName:"Demo"}} data={{records:[{_id:"1",createdAt:new Date().toISOString(),inventoryType:"in",quantity:200,bloodGroup:"O+"}],requests:[]}}/>);
 expect(screen.getByText("200 mL")).toBeInTheDocument();
 expect(screen.getByRole("button",{name:/download pdf/i})).toBeInTheDocument();
});
