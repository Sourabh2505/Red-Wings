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
  await screen.findByText('Blood received');
  expect(localStorage.getItem('token')).toBe('hospital-token');
  fireEvent.click(screen.getAllByRole('button',{name:/new request/i})[0]);
  expect(await screen.findByRole('dialog')).toBeInTheDocument();
  await waitFor(()=>expect(API.get).toHaveBeenCalledWith('/workspace'));
});
