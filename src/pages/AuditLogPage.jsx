import React,{useEffect,useMemo,useState} from 'react';
import {RefreshCw,Download,ChevronLeft,ChevronRight,Landmark,CheckCircle2,Clock3,XCircle,HelpCircle,FileJson,X} from 'lucide-react';
import {api} from '../api';
import StatCard from '../components/StatCard';
import {downloadXlsx} from '../utils/exportXlsx';
// Penny drop logs from rekyc_master.penny_drop_response (server: GET /admin/penny-drop-logs).
// Client name, PAN, mobile and email come from existing_client_details, matched on client code.
const STATUSES={success:{label:'Success',cls:'verified'},failed:{label:'Failed',cls:'rejected'},pending:{label:'Pending',cls:'pending'},unknown:{label:'Unknown',cls:'progress'}};
const fmtDate=v=>v?new Date(v).toLocaleString('en-IN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}):'—';
const parseDay=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?new Date(+m[1],+m[2]-1,+m[3]):null};
const pretty=v=>{if(v==null)return '';if(typeof v==='string'){try{return JSON.stringify(JSON.parse(v),null,2)}catch{return v}}return JSON.stringify(v,null,2)};
const PAGE_SIZE=25;

function RawResponse({log,onClose}){
 return <div className="pdf-preview-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className="modal-card wide">
  <div className="pdf-preview-head"><b><FileJson size={17}/> Penny drop response: {log.client_code||`#${log.request_id}`}{log.attempts>1?` (attempt ${log.attempt} of ${log.attempts})`:''}</b><button className="icon-btn" onClick={onClose}><X/></button></div>
  <div className="modal-body logs"><pre className="raw-json">{pretty(log.raw_response)||'No response stored.'}</pre></div>
 </div></div>
}

export default function AuditLogPage(){
 const [rows,setRows]=useState([]);const [loading,setLoading]=useState(false);const [error,setError]=useState('');
 const [client,setClient]=useState('');const [contact,setContact]=useState('');const [account,setAccount]=useState('');const [status,setStatus]=useState('all');const [from,setFrom]=useState('');const [to,setTo]=useState('');const [page,setPage]=useState(1);const [raw,setRaw]=useState(null);
 const load=async()=>{setLoading(true);setError('');try{const d=await api.pennyDropLogs();setRows(d.items||[])}catch(e){setError(e.message||'Failed to load penny drop logs')}finally{setLoading(false)}};
 useEffect(()=>{load()},[]);
 const totals=useMemo(()=>{const t={all:rows.length};for(const k in STATUSES)t[k]=0;rows.forEach(r=>{if(t[r.status]!=null)t[r.status]++});return t},[rows]);
 const filtered=useMemo(()=>{const f=parseDay(from),e=parseDay(to);const end=e&&new Date(e.getFullYear(),e.getMonth(),e.getDate()+1);const has=(v,q)=>!q||String(v||'').toLowerCase().includes(q.trim().toLowerCase());
  return rows.filter(r=>{const d=r.logged_at&&new Date(r.logged_at);if((f||end)&&!d)return false;
   return has(`${r.client_name||''} ${r.client_code||''} ${r.pan||''}`,client)&&has(`${r.mobile||''} ${r.email||''}`,contact)&&has(`${r.account_number||''} ${r.ifsc||''} ${r.name_at_bank||''} ${r.utr||''} ${r.provider_ref||''}`,account)&&(status==='all'||r.status===status)&&(!f||d>=f)&&(!end||d<end)})},[rows,client,contact,account,status,from,to]);
 useEffect(()=>setPage(1),[client,contact,account,status,from,to]);
 const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));const cur=Math.min(page,pages);const pageRows=filtered.slice((cur-1)*PAGE_SIZE,cur*PAGE_SIZE);
 const exportExcel=()=>downloadXlsx(`penny-drop-logs-${new Date().toLocaleDateString('en-CA')}.xlsx`,
  ['Date','Client Name','Client Code','PAN','Mobile Number','Email','Account Number','IFSC','Name at Bank','UTR','Provider Ref','Message','Status'],
  filtered.map(r=>[fmtDate(r.logged_at),r.client_name||'',r.client_code||'',r.pan||'',r.mobile||'',r.email||'',r.account_number||'',r.ifsc||'',r.name_at_bank||'',r.utr||'',r.provider_ref||'',r.message||'',STATUSES[r.status]?.label||r.status]),'Penny Drop Logs');
 const card=(key,label,icon,tone)=><StatCard label={label} value={totals[key]} icon={icon} sub={key==='all'?'All penny drop attempts':`${STATUSES[key].label} verifications`} tone={tone} active={status===key} onClick={()=>setStatus(status===key&&key!=='all'?'all':key)}/>;
 return <main className="dashboard">
  <div className="page-title"><div><p>OPERATIONS / AUDIT</p><h1>Audit Log</h1><span>Penny drop (bank account verification) logs from ReKYC requests.</span></div><button className="refresh" onClick={load}><RefreshCw size={17} className={loading?'spin':''}/> Refresh</button></div>
  <div className="stats-grid five">{card('all','Total Penny Drops',Landmark,'blue')}{card('success','Successful',CheckCircle2,'green')}{card('failed','Failed',XCircle,'red')}{card('pending','Pending',Clock3,'amber')}{card('unknown','Unknown',HelpCircle,'gray')}</div>
  <div className="content-card">
   <div className="filters">
    <div className="search"><input placeholder="Client name / code / PAN" value={client} onChange={e=>setClient(e.target.value)}/></div>
    <div className="search"><input placeholder="Mobile / email" value={contact} onChange={e=>setContact(e.target.value)}/></div>
    <div className="search"><input placeholder="Account / IFSC / UTR" value={account} onChange={e=>setAccount(e.target.value)}/></div>
    <div className="select-wrap"><select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All Statuses</option>{Object.entries(STATUSES).map(([k,s])=><option key={k} value={k}>{s.label}</option>)}</select></div>
    <div className="date-range"><label>From<input type="date" value={from} max={to||undefined} onChange={e=>setFrom(e.target.value)}/></label><label>To<input type="date" value={to} min={from||undefined} onChange={e=>setTo(e.target.value)}/></label></div>
    <button className="view-btn export-btn" disabled={!filtered.length} onClick={exportExcel}><Download size={16}/> Export Report</button>
   </div>
   <div className="table-wrap"><table>
    <thead><tr><th>Date ↓</th><th>Client Name</th><th>Client Code</th><th>PAN</th><th>Mobile Number</th><th>Email</th><th>Account Number</th><th>IFSC</th><th>Name at Bank</th><th>UTR / Ref</th><th>Message</th><th>Status</th><th>Response</th></tr></thead>
    <tbody>{pageRows.map(r=><tr key={r.id}>
     <td style={{whiteSpace:'nowrap'}}>{fmtDate(r.logged_at)}</td>
     <td>{r.client_name||'—'}</td>
     <td><b>{r.client_code||'—'}</b></td>
     <td className="mono">{r.pan||'—'}</td>
     <td>{r.mobile||'—'}</td>
     <td>{r.email||'—'}</td>
     <td className="mono">{r.account_number||'—'}</td>
     <td className="mono">{r.ifsc||'—'}</td>
     <td>{r.name_at_bank||'—'}</td>
     <td className="mono">{r.utr||r.provider_ref||'—'}</td>
     <td className="log-reason">{r.message||'—'}</td>
     <td><span className={`status-badge ${STATUSES[r.status]?.cls||''}`}>{STATUSES[r.status]?.label||r.status}</span></td>
     <td><button className="view-btn" onClick={()=>setRaw(r)}><FileJson size={15}/> View</button></td>
    </tr>)}</tbody>
   </table>
   {error?<div className="empty" style={{color:'#d64545'}}>Could not load penny drop logs: {error}</div>:!filtered.length&&<div className="empty">{loading?'Loading...':'No penny drop logs match the selected filters.'}</div>}</div>
   {filtered.length>0&&<div className="pager"><span>Showing {(cur-1)*PAGE_SIZE+1}–{Math.min(cur*PAGE_SIZE,filtered.length)} of {filtered.length}</span><div><button className="view-btn" disabled={cur<=1} onClick={()=>setPage(cur-1)}><ChevronLeft size={16}/> Prev</button><span>Page {cur} of {pages}</span><button className="view-btn" disabled={cur>=pages} onClick={()=>setPage(cur+1)}>Next <ChevronRight size={16}/></button></div></div>}
  </div>
  {raw&&<RawResponse log={raw} onClose={()=>setRaw(null)}/>}
 </main>
}
