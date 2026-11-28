import Recommendations from "../components/recommendations/Recommendations";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { useMembershipSelection } from "../context/MembershipContext";
import { getCurrentMember } from "../services/memberService";
import { getMyPurchases } from "../services/purchaseHistoryService";
import { groupPrograms, programDetailsPath, programPlansPath } from "../services/programGroups";
import { eligibleStorefrontOffers, getMemberStorefront } from "../services/storefrontService";
import { ONLINE_PLANS } from "../config/onlinePlans";
import { ProgramImage, money } from "./ExplorePage";

const panel="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const link="text-sm font-semibold text-[#2F80ED] hover:underline";
const button="inline-flex w-fit rounded-xl bg-[#2F80ED] px-4 py-2.5 text-sm font-semibold text-white";

export default function ExploreProgramPage(){
  const {programId}=useParams();
  const member=useQuery({queryKey:["current-member"],queryFn:getCurrentMember});
  const id=member.data?.id;
  const {memberships,loading,error,refresh}=useMembershipSelection();
  const purchases=useQuery({queryKey:["dashboard-purchases",id],queryFn:getMyPurchases,enabled:!!id,refetchOnWindowFocus:true});
  const storefront=useQuery({queryKey:["member-storefront",id],queryFn:getMemberStorefront,enabled:!!id,staleTime:0,refetchOnMount:"always",refetchOnWindowFocus:true,retry:false});
  const program=storefront.data?.programs.find(p=>p.id===programId);
  const group=groupPrograms(memberships,purchases.data?.purchases??[]).find(g=>g.program===programId);
  const ready=!!id&&!member.isError&&!loading&&!error&&purchases.isSuccess&&!purchases.isError&&!purchases.isFetching&&storefront.isSuccess&&!storefront.isError&&!storefront.isFetching;
  const options=program?eligibleStorefrontOffers(program):[];
  const plans=Array.from(new Map(options.map(o=>[o.row.plan.code,o])).values()).map(o=>options.find(x=>x.row.plan.code===o.row.plan.code)!);
  return <main className="mx-auto max-w-[1280px] space-y-5">
    <Link className={link} to="/explore">← Explore programs</Link>
    {member.isError||storefront.isError?<div className={panel} role="alert">Unable to load this program. <button className={link} onClick={()=>{void member.refetch();if(id)void storefront.refetch();}}>Retry</button></div>:member.isPending||storefront.isPending?<p className={panel}>Loading program…</p>:!program?<div className={panel}>This program is not currently published.</div>:<>
      <section className={panel+" space-y-3"}><ProgramImage key={`${program.id}:${program.imageUrl??""}`} program={program} large/><p className="text-xs font-semibold uppercase tracking-wider text-[#2F80ED]">{program.category}</p><h1 className="text-3xl font-bold text-[#12395B]">{program.name}</h1><p className="text-slate-600">{program.summary}</p>{ready&&group?<Link className={button} to={group.members.length===1&&group.members[0]?programDetailsPath(group.members[0].enrollmentId):"/my-programs"}>View my program →</Link>:ready&&options[0]?<a href="#training-options" className={button}>Choose your plan ↓</a>:null}</section>
      {program.about&&<section className={panel+" space-y-2"}><h2 className="text-xl font-bold text-[#12395B]">About the program</h2><p className="whitespace-pre-line text-slate-600">{program.about}</p></section>}
      {!!program.benefits.length&&<section className={panel+" space-y-2"}><h2 className="text-xl font-bold text-[#12395B]">Benefits</h2><ul className="list-disc space-y-2 pl-5 text-slate-600">{program.benefits.map((b,i)=><li key={i}>{b}</li>)}</ul></section>}
      {program.audience&&<section className={panel+" space-y-2"}><h2 className="text-xl font-bold text-[#12395B]">Who is it for?</h2><p className="whitespace-pre-line text-slate-600">{program.audience}</p></section>}
      <section id="training-options" className="space-y-3 scroll-mt-6"><h2 className="text-xl font-bold text-[#12395B]">Training options</h2>
      {error||purchases.isError?<p className={panel}>Unable to verify membership. <button className={link} onClick={()=>{refresh();void purchases.refetch();}}>Retry</button></p>:!ready?<p className={panel}>Checking current availability…</p>:group?<p className={panel}>You already have a current or upcoming membership. Manage your training and renewals in My Programs.</p>:!plans.length?<p className={panel}>No plans are currently available for checkout.</p>:<div className="grid gap-3 sm:grid-cols-2">{plans.map(({row,offer})=><article key={row.plan.code} className={panel+" flex flex-col gap-2"}><h3 className="text-lg font-bold text-[#12395B]">{row.plan.name}</h3><p className="text-sm text-slate-600">{row.planDescription || ONLINE_PLANS.find(p=>p.code===row.plan.code)?.description}</p>{!!row.planBenefits?.length&&<ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">{row.planBenefits.map((b,i)=><li key={i}>{b}</li>)}</ul>}<div className="flex-1"/><p className="text-slate-600">From <strong className="text-xl text-[#12395B]">{money(offer.monthlyEquivalent)}</strong> /month</p><p className="text-xs text-slate-500">{offer.durationMonths} {offer.durationMonths===1?"month":"months"} · {money(offer.amountPayable)} total</p><Link to={programPlansPath(program.id,row.plan.code)} className={button}>{row.purchaseType==="renewal"?"Rejoin with this plan":"Choose plan"} →</Link></article>)}</div>}
      </section>
      {ready&&<Recommendations programId={program.id} limit={6}/>}
    </>}
  </main>;
}
