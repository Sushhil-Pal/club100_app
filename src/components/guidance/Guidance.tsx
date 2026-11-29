import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { apiGet, apiPost, apiPostForm } from "../../services/api";

const base = "/api/method/club100_core.api.member_guidance.";
const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3";
const button = "rounded-xl bg-[#2F80ED] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const field = "w-full rounded-lg border border-slate-300 p-2 text-sm";
const types = ["Nutrition Plan", "Exercise Guidance", "Lifestyle Guidance", "Other"];
type Assignment = { enrollment: string; member: string; member_name: string; program: string; plan: string };
type Guidance = { name: string; enrollment: string; program: string; expert_name: string; title: string; guidance_type: string; instructions: string | null; effective_from: string; review_date: string | null; status: string; published_on: string | null; attachments: { id: string; name: string }[] };
type Result = { enabled?: boolean; guidance: Guidance[] };
type Draft = { title: string; guidance_type: string; instructions: string; effective_from: string; review_date: string };
const fresh = (): Draft => ({title:"",guidance_type:types[0],instructions:"",effective_from:new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()),review_date:""});
const message = (e: unknown) => e instanceof Error ? e.message : "Request failed. Please retry.";
// Confidential guidance is deliberately not stored in the shared React Query cache.
function usePrivate<T>(method: string, params: Record<string,string>) {
  const query = new URLSearchParams(params).toString();
  const [state,setState] = useState<{key:string;data?:T;error?:string;loading:boolean}>({key:"",loading:true});
  const [revision,setRevision] = useState(0);
  const key=method+"?"+query+"#"+revision;
  useEffect(()=>{let current=true;setState({key,loading:true});apiGet<T>(base+method+"?"+query).then(data=>{if(current)setState({key,data,loading:false});}).catch(e=>{if(current)setState({key,error:message(e),loading:false});});return()=>{current=false;};},[key,method,query]);
  return {...(state.key===key?state:{loading:true,data:undefined,error:undefined}),reload:()=>setRevision(n=>n+1)};
}
function Notice({error,retry}:{error:string;retry?:()=>void}) {return <p role="alert" className="text-sm text-red-700">{error} {retry&&<button className="underline" onClick={retry}>Retry</button>}</p>;}
function AttachmentDownload({guidanceId, fileId, audience, name, label}:{guidanceId:string;fileId:string;audience:"member"|"trainer";name:string;label:string}) {
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const download=async()=>{setBusy(true);setError("");try{const response=await fetch(base+"download_attachment?"+new URLSearchParams({guidance_id:guidanceId,file_id:fileId,audience}),{credentials:"include",cache:"no-store"});if(!response.ok)throw new Error("Unable to download this attachment.");const url=URL.createObjectURL(await response.blob());const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){setError(message(e));}finally{setBusy(false);}};
  return <div><button type="button" disabled={busy} className="text-sm font-semibold text-[#2F80ED] underline" onClick={()=>void download()}>{busy?"Downloading…":label}</button>{error&&<Notice error={error}/>}</div>;
}
function GuidanceCard({g,audience,memberLabel}:{g:Guidance;audience:"member"|"trainer";memberLabel?:string}) {
  return <article className="space-y-2 rounded-xl border border-slate-200 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-[#12395B]">{g.title}</h3><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{memberLabel ?? g.status}</span></div>
    <p className="text-xs text-slate-600">{g.guidance_type} · {g.expert_name} · Effective {g.effective_from}{g.review_date?` · Review ${g.review_date}`:""}</p>
    {g.instructions&&<p className="whitespace-pre-wrap break-words text-sm text-slate-700">{g.instructions}</p>}
    {g.attachments.map((a,i)=><AttachmentDownload key={a.id} guidanceId={g.name} fileId={a.id} audience={audience} name={a.name} label={`Download attachment ${i+1} (${a.name})`}/>)}
  </article>;
}
export function MemberGuidance({enrollmentId}:{enrollmentId:string}) {
  const q=usePrivate<Result>("member_guidance",{enrollment_id:enrollmentId});
  if(q.loading)return null;
  if(q.error)return <section className={panel}><Notice error="Unable to load personalized guidance." retry={q.reload}/></section>;
  const rows=q.data?.guidance??[];
  if(!q.data?.enabled&&!rows.length)return null;
  const current=rows.filter(g=>g.status==="Published"&&g.enrollment===enrollmentId);
  const history=rows.filter(g=>!current.includes(g));
  return <section className={panel}><h2 className="text-lg font-semibold text-[#12395B]">Your personalized guidance</h2>{current.length?current.map(g=><GuidanceCard key={g.name} g={g} audience="member" memberLabel="Current guidance"/>):<p className="text-sm text-slate-600">Your assigned expert will share guidance here.</p>}{history.length>0&&<details className="space-y-3"><summary className="cursor-pointer text-sm font-semibold text-[#2F80ED]">Previous guidance ({history.length})</summary>{history.map(g=><GuidanceCard key={g.name} g={g} audience="member" memberLabel="Previous guidance"/>)}</details>}</section>;
}
export function GuidanceAssignments(){
  const q=usePrivate<Assignment[]>("trainer_assignments",{});
  if(q.loading)return null;
  if(q.error)return <section className={panel}><Notice error="Unable to load assigned guidance memberships." retry={q.reload}/></section>;
  if(!q.data?.length)return null;
  return <section className={`${panel} mt-5`}><h2 className="font-semibold text-[#12395B]">My guidance members</h2>{q.data.map(a=><Link className="block rounded-lg border border-slate-200 p-3 text-sm" key={a.enrollment} to={`/trainer/members/${encodeURIComponent(a.member)}`}><strong>{a.member_name}</strong><span className="block text-slate-600">{a.program} · {a.plan}</span></Link>)}</section>;
}
export function TrainerGuidance({memberId}:{memberId:string}){
  const q=usePrivate<Assignment[]>("trainer_assignments",{member_id:memberId});
  const [selected,setSelected]=useState("");
  if(q.loading)return null;
  if(q.error)return <section className={panel}><Notice error="Unable to check assigned guidance memberships." retry={q.reload}/></section>;
  if(!q.data?.length)return null;
  const assignment=q.data.find(a=>a.enrollment===selected)??q.data[0];
  return <section className={`${panel} mt-5`}><h2 className="text-lg font-semibold text-[#12395B]">Personalized guidance</h2><label className="block text-sm">Membership<select className={field} value={assignment.enrollment} onChange={e=>setSelected(e.target.value)}>{q.data.map(a=><option key={a.enrollment} value={a.enrollment}>{a.program} · {a.plan} · {a.enrollment}</option>)}</select></label><Editor key={assignment.enrollment} enrollmentId={assignment.enrollment}/></section>;
}
function Editor({enrollmentId}:{enrollmentId:string}){
  const q=usePrivate<Result>("trainer_guidance",{enrollment_id:enrollmentId});
  const [draft,setDraft]=useState<Draft>(fresh);
  const [id,setId]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [fileKey,setFileKey]=useState(0);
  const change=(key:keyof Draft,value:string)=>setDraft(d=>({...d,[key]:value}));
  const reset=()=>{setId("");setDraft(fresh());setFile(null);setFileKey(k=>k+1);};
  const action=async(fn:()=>Promise<void>)=>{setBusy(true);setError("");setNotice("");try{await fn();q.reload();}catch(e){setError(message(e));}finally{setBusy(false);}};
  const save=async()=>{const result=await apiPost<{id:string}>(base+"save_draft",{...draft,enrollment_id:enrollmentId,guidance_id:id||null,review_date:draft.review_date||null});setId(result.id);return result.id;};
  const onSave=(e:FormEvent)=>{e.preventDefault();void action(async()=>{await save();setNotice("Draft saved.");});};
  const upload=()=>void action(async()=>{if(!file)return;const saved=await save();const body=new FormData();body.append("enrollment_id",enrollmentId);body.append("guidance_id",saved);body.append("file",file);await apiPostForm(base+"upload_attachment",body);setFile(null);setFileKey(k=>k+1);setNotice("Private attachment uploaded.");});
  const publish=()=>{if(!window.confirm("Publish this guidance? It becomes visible to the member and cannot be edited. An existing published version of this type in this membership will be superseded."))return;void action(async()=>{const saved=await save();await apiPost(base+"publish",{enrollment_id:enrollmentId,guidance_id:saved});reset();setNotice("Guidance published.");});};
  const open=(g:Guidance)=>{setId(g.name);setDraft({title:g.title,guidance_type:g.guidance_type,instructions:g.instructions??"",effective_from:g.effective_from,review_date:g.review_date??""});setFile(null);setFileKey(k=>k+1);setNotice("");setError("");};
  const archive=(g:Guidance)=>{if(window.confirm("Archive this guidance? It remains in the member's history."))void action(async()=>{await apiPost(base+"archive",{enrollment_id:enrollmentId,guidance_id:g.name});setNotice("Guidance archived.");});};
  if(q.loading&&!busy)return <p className="text-sm text-slate-500">Loading guidance…</p>;
  if(q.error)return <Notice error={q.error} retry={q.reload}/>;
  const rows=q.data?.guidance??[];
  const current=rows.find(g=>g.name===id);
  return <div className="space-y-4"><form className="space-y-3 rounded-xl border border-slate-200 p-4" onSubmit={onSave}><h3 className="font-semibold">{id?"Edit draft":"Create guidance"}</h3><label className="block text-sm">Title<input className={field} required maxLength={140} value={draft.title} onChange={e=>change("title",e.target.value)}/></label><label className="block text-sm">Type<select className={field} value={draft.guidance_type} onChange={e=>change("guidance_type",e.target.value)}>{types.map(t=><option key={t}>{t}</option>)}</select></label><label className="block text-sm">Instructions<textarea className={field} rows={5} maxLength={30000} value={draft.instructions} onChange={e=>change("instructions",e.target.value)}/></label><div className="grid gap-2 sm:grid-cols-2"><label className="block text-sm">Effective from<input className={field} required type="date" value={draft.effective_from} onChange={e=>change("effective_from",e.target.value)}/></label><label className="block text-sm">Review date<input className={field} type="date" value={draft.review_date} onChange={e=>change("review_date",e.target.value)}/></label></div><label className="block text-sm">Private attachment (PDF, PNG, JPEG, up to 5 MB each)<input className={field} key={fileKey} type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e=>setFile(e.target.files?.[0]??null)}/></label><button type="button" disabled={busy||!file||!draft.title||!draft.effective_from} className={button} onClick={upload}>Save draft & upload</button>{current?.attachments.map((a,i)=><AttachmentDownload key={a.id} guidanceId={current.name} fileId={a.id} audience="trainer" name={a.name} label={`Attachment ${i+1} (${a.name})`}/>)}<div className="flex flex-wrap gap-2"><button className={button} disabled={busy} type="submit">Save draft</button><button className={button} disabled={busy||!draft.title||!draft.effective_from||!!file} type="button" onClick={publish}>Publish guidance</button><button type="button" disabled={busy} className="text-sm underline" onClick={reset}>New draft</button></div>{error&&<Notice error={error}/>} {notice&&<p role="status" className="text-sm text-green-700">{notice}</p>}</form>{rows.map(g=><div key={g.name} className="space-y-2"><GuidanceCard g={g} audience="trainer"/>{g.status==="Draft"&&<button disabled={busy} onClick={()=>open(g)} className="text-sm font-semibold text-[#2F80ED]">Edit draft</button>}{g.status==="Published"&&<button disabled={busy} onClick={()=>archive(g)} className="text-sm font-semibold text-[#2F80ED]">Archive guidance</button>}</div>)}</div>;
}
