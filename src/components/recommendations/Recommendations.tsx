import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getCurrentMember } from "../../services/memberService";
import { getRecommendations, type Recommendation } from "../../services/recommendationService";
import { eligibleStorefrontOffers, storefrontDetailsPath } from "../../services/storefrontService";

export function useRecommendations(programId?: string) {
  const member = useQuery({queryKey:["current-member"],queryFn:getCurrentMember});
  const id = member.data?.id;
  return useQuery({queryKey:["member-recommendations",id,programId ?? null],queryFn:()=>getRecommendations(programId),enabled:!!id&&!member.isError,staleTime:0,refetchOnMount:"always",refetchOnWindowFocus:true,retry:false});
}
const money=(value:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2,minimumFractionDigits:0}).format(value);
export function RecommendationCards({items,title}:{items:Recommendation[];title:string}) {
  const valid=items.filter(r=>eligibleStorefrontOffers(r.program).length>0);
  if (!valid.length) return null;
  return <section className="space-y-3"><h2 className="text-xl font-bold text-[#12395B]">{title}</h2><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{valid.map(r=>{
    const p=r.program;const best=eligibleStorefrontOffers(p)[0];
    return <article key={p.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      {p.imageUrl?.startsWith("/files/")&&<img src={p.imageUrl} alt="" loading="lazy" className="aspect-video w-full rounded-xl object-cover"/>}
      <p className="text-xs font-semibold uppercase tracking-wider text-[#2F80ED]">{p.category}</p><h3 className="text-lg font-bold text-[#12395B]">{p.name}</h3>
      {p.summary&&<p className="text-sm text-slate-600">{p.summary}</p>}
      {!!r.reasons.length&&<ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">{r.reasons.map(reason=><li key={reason}>{reason}</li>)}</ul>}
      <div className="mt-auto"><p className="text-sm text-slate-600">From <strong>{money(best.offer.monthlyEquivalent)}</strong> /month</p><p className="text-xs text-slate-500">{best.offer.durationMonths} months · {money(best.offer.amountPayable)} total</p></div>
      <Link className="w-fit text-sm font-semibold text-[#2F80ED] hover:underline" to={storefrontDetailsPath(p.id)}>Explore program →</Link>
    </article>;
  })}</div></section>;
}
export default function Recommendations({programId,limit=2}:{programId?:string;limit?:number}) {
  const query=useRecommendations(programId);
  if (!query.isSuccess||query.isFetching||query.isError) return null;
  return <RecommendationCards items={query.data.slice(0,limit)} title={programId?"Complement your training":"Recommended for you"}/>;
}
