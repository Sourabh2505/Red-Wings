import React from "react";
import {render, screen, fireEvent, waitFor} from "@testing-library/react";
import {UnitsPage,PlanningPage,NetworkPage,CampsPage} from "./Modules";
import API from "./services/API";
jest.mock("./services/API",()=>({__esModule:true,default:{get:jest.fn(),post:jest.fn(),patch:jest.fn()}}));
jest.mock("qrcode",()=>({__esModule:true,default:{toDataURL:(id,options,cb)=>cb(null,"data:image/png;base64,QR")}}));
const user={_id:"centre",role:"organisation",organisationName:"Demo Centre"};
const hospital={_id:"hospital",role:"hospital",hospitalName:"Demo Hospital"};
const sample={_id:"507f1f77bcf86cd799439011",organisation:user,bloodGroup:"O+",component:"plasma",quantity:200,expiryAt:"2099-12-23",collectedAt:"2026-12-22",status:"recorded",storageArea:"Demo storage A",history:[{status:"recorded",actor:user,at:"2026-12-22"}]};
beforeEach(()=>jest.clearAllMocks());
test("unit register opens QR and shows status history",async()=>{
 API.get.mockResolvedValue({data:{units:[sample],total:1}});
 render(<UnitsPage user={user} people={[hospital]}/>);
 await screen.findByText("plasma");
 fireEvent.click(screen.getByRole("button",{name:/^open$/i}));
 await screen.findByAltText(/QR code for RW-U/);
 expect(screen.getByText("Unit history")).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Record transfer"})).toBeDisabled();
});
test("network reveals recorded stock and opens hospital request",async()=>{
 API.get.mockResolvedValue({data:{facilities:[{...user,stock:[{group:"O+",volume:500}]},hospital]}});
 const open=jest.fn();
 render(<NetworkPage user={hospital} onRequest={open}/>);
 fireEvent.click(await screen.findByRole("button",{name:/Demo Centre/}));
 expect(screen.getByText("500 mL recorded balance")).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button",{name:/request inventory/i}));
 expect(open).toHaveBeenCalledWith(expect.objectContaining({_id:"centre"}));
});
test("donor can book a fictional camp",async()=>{
 const camp={_id:"camp",title:"Demo drive",organisation:user,location:"Demo Central Hall",startsAt:"2099-12-23",capacity:10,booked:0,status:"open"};
 API.get.mockResolvedValue({data:{camps:[camp],bookings:[]}});
 API.post.mockResolvedValue({data:{success:true}});
 const confirm=jest.spyOn(window,"confirm").mockReturnValue(true);
 render(<CampsPage user={{_id:"donor",role:"donar"}}/>);
 fireEvent.click(await screen.findByRole("button",{name:/book appointment/i}));
 await waitFor(()=>expect(API.post).toHaveBeenCalledWith("/modules/camps/camp/book",{}));
 await screen.findByText("Appointment registered.");
 await waitFor(()=>expect(screen.getByRole("button",{name:/book appointment/i})).toBeEnabled());
 confirm.mockRestore();
});
test("planning exposes baseline and regression selection",async()=>{
 API.get.mockResolvedValue({data:{days:[{date:"2026-12-22",volume:100,count:1}],forecast:[{date:"2026-12-24",volume:50}],trendForecast:[],previous:0,recent:100,activeDays:4,dailyEstimate:50}});
 render(<PlanningPage/>);
 await screen.findByText("50 mL");
 fireEvent.change(screen.getByRole("combobox",{name:/projection method/i}),{target:{value:"trend"}});
 expect(screen.getByText(/not enough recorded activity to publish/i)).toBeInTheDocument();
});
