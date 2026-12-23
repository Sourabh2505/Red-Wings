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
test("PDF renderer creates page objects, cross-reference and EOF",()=>{
 const pdf=buildReportPdf("Test",Array.from({length:40},(_,i)=>"row "+i));
 expect(pdf.startsWith("%PDF-1.4")).toBe(true);
 expect(pdf).toContain("/Count 2");
 expect(pdf).toContain("startxref");
 expect(pdf.endsWith("%%EOF\n")).toBe(true);
 const pos=Number(pdf.match(/startxref\n(\d+)/)[1]);expect(pdf.slice(pos,pos+4)).toBe("xref");
});
test("report preview includes loaded totals",()=>{
 render(<ReportsPage user={{role:"organisation",organisationName:"Demo"}} data={{records:[{_id:"1",createdAt:new Date().toISOString(),inventoryType:"in",quantity:200,bloodGroup:"O+"}],requests:[]}}/>);
 expect(screen.getByText("200 mL")).toBeInTheDocument();
 expect(screen.getByRole("button",{name:/download pdf/i})).toBeInTheDocument();
});
