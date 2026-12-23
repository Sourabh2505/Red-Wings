import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import API from './services/API';

jest.mock('./services/API', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
}));

const org={_id:'1',role:'organisation',organisationName:'Red Wings Demo'};
const hospital={_id:'2',role:'hospital',hospitalName:'Demo Hospital'};
const donor={_id:'3',role:'donar',name:'Demo Donor'};
const sessions={organisation:{user:org,token:'org-token'},hospital:{user:hospital,token:'hospital-token'},donar:{user:donor,token:'donor-token'}};
const workspace={success:true,records:[],people:[hospital,donor,org],requests:[],summary:[{_id:{bloodGroup:'O+',type:'in'},quantity:2000}],totalRecords:0};

beforeEach(()=>{
  localStorage.clear();
  sessionStorage.clear();
  jest.clearAllMocks();
  API.post.mockResolvedValue({data:{success:true,sessions}});
  API.get.mockResolvedValue({data:workspace});
});

test('renders public landing and role choices',()=>{
  render(<MemoryRouter><App/></MemoryRouter>);
  expect(screen.getByRole('heading',{name:/every donation/i})).toBeInTheDocument();
  expect(screen.getByRole('button',{name:/launch live demo/i})).toBeInTheDocument();
});

test('launches seeded demo and switches to hospital workspace',async()=>{
  render(<MemoryRouter><App/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/launch live demo/i}));
  await screen.findByRole('heading',{name:'Overview'});
  await screen.findByText('Blood available');
  expect(API.post).toHaveBeenCalledWith('/auth/demo',{});
  const roleSelect=screen.getByRole('combobox',{name:/view as/i});
  fireEvent.change(roleSelect,{target:{value:'hospital'}});
  await screen.findByText('Incoming volume');
  expect(localStorage.getItem('token')).toBe('hospital-token');
  fireEvent.click(screen.getAllByRole('button',{name:/new request/i})[0]);
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
  await waitFor(()=>expect(API.get).toHaveBeenCalledWith('/workspace'));
});

test('opens a request, records a dispatch and displays its new status',async()=>{
  const request={_id:'507f1f77bcf86cd799439011',organisation:org,hospital,bloodGroup:'O+',quantity:250,status:'approved',priority:'expedited',createdAt:'2026-12-22T10:00:00Z'};
  let state={...workspace,requests:[request]};
  API.get.mockImplementation(async()=>({data:state}));
  API.patch.mockImplementation(async(url,payload)=>{
    state={...state,requests:[{...request,status:payload.status,movement:'507f1f77bcf86cd799439012'}]};
    return {data:{success:true}};
  });
  const confirm=jest.spyOn(window,'confirm').mockReturnValue(true);
  render(<MemoryRouter><App/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/launch live demo/i}));
  await screen.findByText('Blood available');
  fireEvent.click(screen.getByRole('link',{name:/hospital requests/i}));
  fireEvent.click(await screen.findByRole('button',{name:/^open$/i}));
  fireEvent.click(screen.getByRole('button',{name:/record dispatch/i}));
  await waitFor(()=>expect(API.patch).toHaveBeenCalledWith('/workspace/requests/'+request._id,{status:'dispatched'}));
  await screen.findByText('Movement reference');
  confirm.mockRestore();
});

test('audit trail displays and filters server events',async()=>{
  API.get.mockResolvedValue({data:{...workspace,audit:[{_id:'event-1',actor:org,event:'movement.issued',target:'507f1f77bcf86cd799439011',bloodGroup:'A+',quantity:250,createdAt:'2026-12-22T10:00:00Z'}],auditTotal:1}});
  render(<MemoryRouter><App/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/launch live demo/i}));
  await screen.findByText('Blood available');
  fireEvent.click(screen.getByRole('link',{name:/audit trail/i}));
  await screen.findByText('Inventory issued');
  fireEvent.change(screen.getByRole('combobox',{name:/event type/i}),{target:{value:'request'}});
  expect(screen.getByText('No matching events')).toBeInTheDocument();
});
