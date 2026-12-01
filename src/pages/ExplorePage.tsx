import { useRecommendations, RecommendationCards } from "../components/recommendations/Recommendations";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useMembershipSelection } from "../context/MembershipContext";
import { getCurrentMember } from "../services/memberService";
import { getMyPurchases } from "../services/purchaseHistoryService";
import { groupPrograms, programDetailsPath } from "../services/programGroups";
import { eligibleStorefrontOffers, getMemberStorefront, storefrontDetailsPath, type StorefrontProgram } from "../services/storefrontService";

const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const link = "text-sm font-semibold text-[#2F80ED] hover:underline";
const button = "inline-flex w-fit items-center justify-center rounded-xl bg-[#2F80ED] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1F6FD1]";
export const money = (amount: number) => new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR",maximumFractionDigits:2,minimumFractionDigits:0}).format(amount);
const preferredCategories = ["Fitness", "Wellness", "Women Care", "Other"];

export function ProgramImage({program,large=false}:{program:StorefrontProgram;large?:boolean}) {
  const [failed,setFailed] = useState(false);
  return <div className={`flex items-center justify-center overflow-hidden rounded-xl bg-blue-50 ${large?"aspect-video":"h-32 sm:h-40"}`}>
    {program.imageUrl?.startsWith("/files/")&&!failed ? <img src={program.imageUrl} alt="" loading="lazy" className={`h-full w-full ${large?"object-contain":"object-cover"}`} onError={()=>setFailed(true)}/> :
      <div className="flex flex-col items-center gap-2 text-[#2F80ED]">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-9 w-9"><path d="M3 12h4l3-7 4 14 3-7h4"/><path d="M4 4h3M5.5 2.5v3M17 20h3M18.5 18.5v3"/></svg>
        <span className="text-xs font-semibold uppercase tracking-wider">{program.category}</span>
      </div>}
  </div>;
}

export default function ExplorePage(){
  const [category,setCategory] = useState("All Programs");
  const {memberships,loading,error,refresh} = useMembershipSelection();
  const member = useQuery({queryKey:["current-member"],queryFn:getCurrentMember});
  const id = member.data?.id;
  const purchases = useQuery({queryKey:["dashboard-purchases",id],queryFn:getMyPurchases,enabled:!!id,refetchOnWindowFocus:true});
  const storefront = useQuery({queryKey:["member-storefront",id],queryFn:getMemberStorefront,enabled:!!id,staleTime:0,refetchOnMount:"always",refetchOnWindowFocus:true,retry:false});
  const groups = groupPrograms(memberships,purchases.data?.purchases??[]);
  const owned = new Map(groups.map(g=>[g.program,g]));
  const programs = storefront.data?.programs??[];
  const categories = preferredCategories.filter(c=>programs.some(p=>p.category===c));
  const currentCategory = categories.includes(category)?category:"All Programs";
  const visible = programs.filter(p=>currentCategory==="All Programs"||p.category===currentCategory);
  const recommendations = useRecommendations();
  const ownershipReady = !!id&&!member.isError&&!loading&&!error&&purchases.isSuccess&&!purchases.isError;
  const canChoose = ownershipReady&&!purchases.isFetching&&storefront.isSuccess&&!storefront.isFetching&&!storefront.isError;
  const recommended = canChoose && recommendations.isSuccess && !recommendations.isFetching && !recommendations.isError ? recommendations.data.filter(r=>visible.some(p=>p.id===r.programId)&&!owned.has(r.programId)&&eligibleStorefrontOffers(r.program).length>0) : [];
  const recommendedIds=new Set(recommended.map(r=>r.programId));
  return <div className="mx-auto max-w-[1280px] space-y-5">
    <header><p className="text-xs font-bold uppercase tracking-wider text-[#2F80ED]">Discover your next step</p><h1 className="mt-2 text-3xl font-bold text-[#12395B]">Explore</h1><p className="mt-2 text-slate-600">Discover new ways to achieve your fitness and wellness goals.</p></header>
    <section className="rounded-2xl border border-blue-100 bg-blue-50 p-5 sm:flex sm:items-center sm:justify-between sm:gap-5">
      <div className="space-y-1"><p className="text-xs font-bold uppercase tracking-wider text-[#2F80ED]">One-on-one consultations</p><h2 className="text-xl font-bold text-[#12395B]">Book an Expert</h2><p className="text-sm text-slate-600">Discover personalised fitness and wellness guidance from our experts.</p></div>
      <Link to="/explore/experts" className={`${button} mt-4 shrink-0 sm:mt-0`}>Explore services →</Link>
    </section>
    {member.isError||storefront.isError ? <div className={panel} role="alert">Unable to load programs. <button className={link} onClick={()=>{void member.refetch();if(id)void storefront.refetch();}}>Retry</button></div> : member.isPending||storefront.isPending ? <p className={panel}>Loading programs…</p> : <>
      <div className="flex flex-wrap gap-2" aria-label="Program categories">
        {["All Programs",...categories].map(c=><button type="button" key={c} aria-pressed={currentCategory===c} onClick={()=>setCategory(c)} className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${currentCategory===c?"border-[#2F80ED] bg-[#2F80ED] text-white":"border-slate-200 bg-white text-slate-700 hover:border-blue-300"}`}>{c}</button>)}
      </div>
      {(error||purchases.isError)&&<div className={panel} role="alert">Unable to check your memberships. <button className={link} onClick={()=>{refresh();void purchases.refetch();}}>Retry</button></div>}
      {!ownershipReady&&!error&&!purchases.isError&&<p className="text-sm text-slate-500">Checking your existing programs…</p>}
      {ownershipReady&&(storefront.isFetching||purchases.isFetching)&&<p className="text-sm text-slate-500" role="status">Checking current availability…</p>}
      <RecommendationCards title="Complement your training" items={recommended.filter(r=>r.sources.includes("related"))}/>
      <RecommendationCards title="Recommended for you" items={recommended.filter(r=>!r.sources.includes("related"))}/>
      {(ownershipReady ? [{label:"Discover new programs",items:visible.filter(p=>!owned.has(p.id)&&!recommendedIds.has(p.id))},{label:"Your existing programs",items:visible.filter(p=>owned.has(p.id))}] : [{label:"Programs",items:visible}]).filter(section=>section.items.length>0).map(section=><section key={section.label} className="space-y-3"><h2 className="text-xl font-bold text-[#12395B]">{section.label}</h2><div className={section.label==="Discover new programs"&&section.items.length===1?"grid gap-4":"grid gap-4 sm:grid-cols-2 xl:grid-cols-3"}>
        {section.items.map(program=>{
          const group = owned.get(program.id);
          const term = group?.members[0];
          const options = eligibleStorefrontOffers(program);
          const best = options[0];
          const planCount = new Set(options.map(option=>option.row.plan.code)).size;
          const hasTrial = !!group?.members.some(m=>m.isTrial&&m.status==="Active");
          const active = !!group?.members.some(m=>m.status==="Active");
          const featured=section.label==="Discover new programs"&&section.items.length===1;
          return <article key={program.id} className={`${panel} ${featured?"grid gap-4 md:grid-cols-2 md:items-center":"flex flex-col gap-3"}`}>
            <ProgramImage key={`${program.id}:${program.imageUrl??""}`} program={program} large={featured}/>
            <div className="flex flex-col gap-3"><div className="space-y-1"><p className="text-xs font-semibold uppercase tracking-wider text-[#2F80ED]">{program.category}</p><h3 className="text-xl font-bold text-[#12395B]">{program.name}</h3>{program.summary&&<p className="text-sm leading-relaxed text-slate-600">{program.summary}</p>}</div>
            <div className="flex-1"/>
            {ownershipReady&&group ? <div className="space-y-2 border-t border-slate-100 pt-3"><p className="text-sm font-semibold text-emerald-700">{active?(hasTrial?"Free trial active":"Already enrolled"):"Upcoming membership"}</p><Link to={storefrontDetailsPath(program.id)} className={link}>About this program →</Link><br/><Link to={group.members.length===1&&term?programDetailsPath(term.enrollmentId):"/my-programs"} className={link}>{active?"View my program":"View membership"} →</Link></div> : !canChoose ? <p className="text-sm text-slate-500">{error||purchases.isError?"Membership status unavailable":"Checking availability…"}</p> : best ? <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="text-sm text-slate-600">From <span className="text-xl font-bold text-[#12395B]">{money(best.offer.monthlyEquivalent)}</span> /month</p>
              <p className="text-xs text-slate-500">{best.row.plan.name} · {best.offer.durationMonths} {best.offer.durationMonths===1?"month":"months"} · {money(best.offer.amountPayable)} total</p>
              <p className="text-xs text-slate-500">{planCount} available {planCount===1?"plan":"plans"}</p>
              <Link className={button} to={storefrontDetailsPath(program.id)}>Explore program →</Link>
            </div> : <div className="border-t border-slate-100 pt-3"><p className="text-sm font-semibold text-slate-600">Checkout currently unavailable</p><p className="mt-1 text-xs text-slate-500">Check My Programs or purchase history for existing memberships and pending payments.</p></div>}
            </div>
          </article>;
        })}
      </div></section>)}
      {!visible.length&&<div className={panel}>No programs are currently published in this category.</div>}
      <div className="flex flex-wrap gap-4 text-sm"><Link to="/my-programs" className={link}>My programs →</Link><Link to="/my-purchases" className={link}>Purchase history →</Link></div>
    </>}
  </div>;
}
