import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { getCurrentMember } from "../services/memberService";
import { appointmentCheckoutPath, expertDetailsPath, getExpertCatalogue, getMemberAppointment, type ExpertService } from "../services/expertService";
import ExpertAvailability from "./ExpertAvailability";
import { money } from "./ExplorePage";

const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const link = "text-sm font-semibold text-[#2F80ED] hover:underline";
const button = "inline-flex w-fit items-center justify-center rounded-xl bg-[#2F80ED] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1F6FD1]";

function Picture({url, name, portrait = false, compact = false}: {url: string | null; name: string; portrait?: boolean; compact?: boolean}) {
  const [failed, setFailed] = useState(false);
  return <div className={`flex shrink-0 items-center justify-center overflow-hidden bg-blue-50 text-[#2F80ED] ${portrait ? "h-16 w-16 rounded-full" : compact ? "h-24 w-28 rounded-xl sm:h-32 sm:w-48" : "aspect-video rounded-xl"}`}>
    {url?.startsWith("/files/") && !failed ? <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setFailed(true)} /> : portrait ? <span className="text-lg font-semibold">{name.trim().slice(0, 1).toUpperCase()}</span> : <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-12 w-12"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2M9 17h6m-3-3v6"/></svg>}
  </div>;
}

function ServicePrice({service}: {service: ExpertService}) {
  return <div className="space-y-1"><p className="text-sm text-slate-600">{service.durationMinutes} min · Online · One-on-one</p><p className="text-xl font-bold text-[#12395B]">{money(Number(service.price))} <span className="text-xs font-normal text-slate-500">/ consultation</span></p></div>;
}

export default function ExpertServicesPage() {
  const {serviceId} = useParams();
  const [category, setCategory] = useState<string | null>(null);
  const member = useQuery({queryKey:["current-member"], queryFn:getCurrentMember});
  const id = member.data?.id;
  const catalogue = useQuery({queryKey:["member-expert-catalogue", id], queryFn:getExpertCatalogue, enabled:!!id && !member.isError, staleTime:0, refetchOnMount:"always", refetchOnWindowFocus:true, retry:false});
  const bookingEnabled = catalogue.data?.bookingEnabled === true;
  const current = useQuery({queryKey:["member-current-appointment",id],queryFn:()=>getMemberAppointment(),enabled:!!id && bookingEnabled,staleTime:0,refetchOnMount:"always",refetchOnWindowFocus:true,refetchInterval:15000,retry:false});
  const services = catalogue.data?.services ?? [];
  const categories = Array.from(new Set(services.map(s=>s.category).filter(Boolean))).sort();
  const selected = category && categories.includes(category) ? category : null;
  const visible = services.filter(s=>!selected || s.category===selected);
  const service = services.find(s=>s.id===serviceId);
  return <div className="mx-auto max-w-[1280px] space-y-5">
    <Link className={link} to={serviceId ? "/explore/experts" : "/explore"}>← {serviceId ? "Book an Expert" : "Explore"}</Link>
    <div><Link className={button} to="/my-appointments">My Appointments →</Link></div>
    <header><p className="text-xs font-bold uppercase tracking-wider text-[#2F80ED]">Personalised guidance</p><h1 className="mt-2 text-3xl font-bold text-[#12395B]">{serviceId && service ? service.name : "Book an Expert"}</h1><p className="mt-2 text-slate-600">Connect one-on-one with our fitness and wellness experts.</p></header>
    {member.isError || catalogue.isError ? <div className={panel} role="alert">Unable to load expert services. <button type="button" className={link} onClick={()=>{void member.refetch(); if(id) void catalogue.refetch();}}>Retry</button></div> : member.isPending || catalogue.isPending ? <p className={panel} role="status">Loading expert services…</p> : <>
      {!bookingEnabled ? <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-[#12395B]" role="status">Online appointment booking is not yet available in the app. You can browse services and preview available appointment times.</div> : current.isError ? <div className={panel} role="alert">Unable to check your existing appointment. <button type="button" className={link} onClick={()=>void current.refetch()}>Retry</button></div> : current.data ? <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-[#12395B]"><p className="font-semibold">{current.data.status === "Review" ? "An appointment payment requires review. Do not pay again." : "You have an existing appointment checkout."}</p><Link className={link} to={appointmentCheckoutPath(current.data.appointmentId)}>View existing appointment →</Link></div> : null}
      {catalogue.isFetching && <p className="text-sm text-slate-500" role="status">Refreshing services…</p>}
      {serviceId ? !service ? <p className={panel}>This service is not currently available. <Link className={link} to="/explore/experts">Browse services</Link></p> : <>
        <section className={`${panel} flex items-start gap-4 sm:items-center`}>
          <Picture key={`${service.id}:${service.imageUrl}`} url={service.imageUrl} name={service.name} compact/>
          <div className="min-w-0 space-y-2"><p className="text-xs font-bold uppercase tracking-wider text-[#2F80ED]">{service.category}</p>{service.description && <p className="whitespace-pre-line break-words text-slate-600">{service.description}</p>}<ServicePrice service={service}/></div>
        </section>
        {id && <ExpertAvailability key={`${id}:${service.id}`} service={service} memberId={id} bookingEnabled={bookingEnabled} canReserve={bookingEnabled && current.isSuccess && !current.isFetching && current.data===null}/>}
      </> : <>
        {categories.length>1 && <div className="flex flex-wrap gap-2" aria-label="Expert service categories">{[null,...categories].map(c=><button key={c ?? "all"} type="button" aria-pressed={selected===c} onClick={()=>setCategory(c)} className={`rounded-full border px-4 py-2 text-sm font-semibold ${selected===c?"border-[#2F80ED] bg-[#2F80ED] text-white":"border-slate-200 bg-white text-slate-700"}`}>{c ?? "All Services"}</button>)}</div>}
        {!visible.length ? <p className={panel}>No expert services are currently published.</p> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{visible.map(s=><article key={s.id} className={`${panel} flex flex-col gap-3`}><Picture key={`${s.id}:${s.imageUrl}`} url={s.imageUrl} name={s.name}/><p className="text-xs font-bold uppercase tracking-wider text-[#2F80ED]">{s.category}</p><h2 className="text-xl font-bold text-[#12395B]">{s.name}</h2>{s.description && <p className="line-clamp-3 break-words text-sm text-slate-600">{s.description}</p>}<div className="flex-1"/><ServicePrice service={s}/><p className="text-xs text-slate-500">{s.experts.length} {s.experts.length===1?"expert":"experts"}</p><Link className={button} to={expertDetailsPath(s.id)}>View experts →</Link></article>)}</div>}
      </>}
    </>}
  </div>;
}
