import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { appointmentCheckoutPath, reserveAppointment, getExpertAvailability, getExpertSlots, type ExpertService, type ExpertSlot } from "../services/expertService";

const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const selectedClass = "border-[#2F80ED] bg-blue-50 text-[#12395B] ring-1 ring-[#2F80ED]";
const normalClass = "border-slate-200 bg-white text-slate-700 hover:border-blue-300";
const dateKey = (offset = 0) => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => Number(parts.find(p => p.type === type)?.value);
  return new Date(Date.UTC(part("year"), part("month") - 1, part("day") + offset)).toISOString().slice(0, 10);
};
const dateLabel = (date: string) => new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"));
const timeLabel = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
function ExpertPhoto({expert}: {expert: ExpertService["experts"][number]}) {
  const [failed, setFailed] = useState(false);
  return <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 font-semibold text-[#12395B]">{expert.imageUrl?.startsWith("/files/") && !failed ? <img src={expert.imageUrl} alt="" className="h-full w-full object-cover" onError={() => setFailed(true)}/> : expert.name.trim().slice(0, 1).toUpperCase()}</span>;
}
const slotKey = (slot: ExpertSlot) => `${slot.expertId}:${slot.startTime}:${slot.endTime}`;

export default function ExpertAvailability({ service, memberId, bookingEnabled, canReserve }: { service: ExpertService; memberId: string; bookingEnabled: boolean; canReserve: boolean }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const lock = useRef(false);
  const [reserving, setReserving] = useState(false);
  const [reserveError, setReserveError] = useState("");
  const [expertChoice, setExpertChoice] = useState("");
  const [dateChoice, setDateChoice] = useState("");
  const [selection, setSelection] = useState("");
  const today = dateKey();
  const max = dateKey(30);
  const expert = service.experts.find(e => e.id === expertChoice) ?? (service.experts.length === 1 ? service.experts[0] : undefined);
  const calendar = useQuery({ queryKey: ["member-expert-calendar", memberId, service.id, expert?.id, today, max], queryFn: () => getExpertAvailability(service.id, expert!.id, today, max), enabled: !!expert, staleTime: 0, refetchOnMount: "always", refetchOnWindowFocus: true, retry: false });
  const days = calendar.data?.days ?? [];
  const next = days.find(d => d.slotCount > 0);
  const date = dateChoice >= today && dateChoice <= max ? dateChoice : next?.date ?? today;
  const quickDates = Array.from({length:7}, (_,i) => dateKey(i));
  const timezone = (value: string) => ["Asia/Kolkata", "Asia/Calcutta"].includes(value) ? "IST" : value;
  const chooseDate = (d: string) => {setDateChoice(d);setSelection("");};
  const query = useQuery({ queryKey: ["member-expert-slots", memberId, service.id, expert?.id, date], queryFn: () => getExpertSlots(service.id, date, expert!.id), enabled: !!expert && !!calendar.data && !calendar.isError, staleTime: 0, refetchOnMount: "always", refetchOnWindowFocus: true, retry: false });
  const slots = query.data?.slots ?? [];
  const selected = !calendar.isError && !query.isFetching && !query.isError ? slots.find(s => `${date}:${slotKey(s)}` === selection) : undefined;
  const reserve = async () => {
    if (lock.current || !selected || !canReserve || !query.data?.bookingEnabled || !calendar.data?.bookingEnabled || calendar.isFetching) return;
    lock.current = true; setReserving(true); setReserveError("");
    try {
      const hold = await reserveAppointment(service,date,selected);
      navigate(appointmentCheckoutPath(hold.id));
    } catch (error) {
      setReserveError(error instanceof Error ? error.message : "Unable to reserve appointment. Check availability again.");
      setSelection("");
    } finally {
      await Promise.all([qc.invalidateQueries({queryKey:["member-current-appointment",memberId]}),qc.invalidateQueries({queryKey:["member-expert-calendar",memberId]}),qc.invalidateQueries({queryKey:["member-expert-slots",memberId]})]);
      lock.current = false; setReserving(false);
    }
  };
  const groups = [{ label: "Morning", from: 0, to: 12 }, { label: "Afternoon", from: 12, to: 17 }, { label: "Evening", from: 17, to: 24 }];
  return <section className="space-y-4">
    {reserveError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{reserveError}</p>}
    {reserving && <p role="status" className="text-sm text-slate-600">Reserving appointment…</p>}
    <fieldset disabled={reserving} className="space-y-4">
    <div className={panel}>
      <h2 className="mb-3 text-xl font-bold text-[#12395B]">1. Select your expert</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{service.experts.map(e => <button key={e.id} type="button" aria-pressed={expert?.id === e.id} onClick={() => { setExpertChoice(e.id); setDateChoice(""); setSelection(""); }} className={`flex items-center gap-3 rounded-xl border p-3 text-left ${expert?.id === e.id ? selectedClass : normalClass}`}>
        <ExpertPhoto key={`${e.id}:${e.imageUrl}`} expert={e}/><span className="min-w-0 flex-1"><span className="block break-words font-semibold">{e.name}</span><span className="text-xs text-slate-500">Online consultation</span></span>{expert?.id === e.id && <span aria-hidden="true">✓</span>}</button>)}</div>
    </div>
    {expert && <>
      <div className={panel}>
        <h2 className="mb-3 text-xl font-bold text-[#12395B]">2. Choose a date</h2>
        {calendar.isPending ? <p role="status" className="text-sm text-slate-600">Finding available dates…</p> : calendar.isError ? <p role="alert" className="text-sm text-red-700">Unable to load available dates. <button type="button" onClick={()=>void calendar.refetch()} className="font-semibold underline">Retry</button></p> : <>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">{quickDates.map(d => {const info=days.find(x=>x.date===d);const available=!!info?.slotCount;const parsed=new Date(d+"T00:00:00Z");return <button key={d} type="button" disabled={!available} aria-pressed={date===d} aria-label={`${dateLabel(d)}, ${info?.slotCount ?? 0} available times`} onClick={()=>chooseDate(d)} className={`rounded-xl border p-2 text-sm ${!available ? "border-slate-200 bg-slate-100 text-slate-400" : date===d ? selectedClass : normalClass}`}><span className="block text-xs">{new Intl.DateTimeFormat("en-IN",{weekday:"short",timeZone:"UTC"}).format(parsed)}</span><span className="block font-semibold">{new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",timeZone:"UTC"}).format(parsed)}</span><span className="block text-xs">{available ? `${info?.slotCount} times` : "Unavailable"}</span></button>;})}</div>
          {next ? <button type="button" onClick={()=>chooseDate(next.date)} className="mt-3 rounded-xl bg-blue-50 p-3 text-left text-sm font-semibold text-[#12395B] hover:bg-blue-100">Next available: {dateLabel(next.date)} · {timeLabel(next.firstStartTime!)} →</button> : <p role="status" className="mt-3 text-sm text-slate-600">No appointments available within the next 30 days.</p>}
          <label className="mt-4 flex flex-wrap items-center gap-3 text-sm font-semibold text-slate-700">Choose another available date <select value={days.some(d=>d.date===date && d.slotCount>0)?date:""} onChange={e=>{if(e.target.value)chooseDate(e.target.value);}} className="rounded-lg border border-slate-300 bg-white p-2"><option value="" disabled>Select date</option>{days.filter(d=>d.slotCount>0).map(d=><option key={d.date} value={d.date}>{new Intl.DateTimeFormat("en-IN",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(d.date+"T00:00:00Z"))} · {d.slotCount} times</option>)}</select></label>
          {calendar.isFetching && <p role="status" className="mt-2 text-xs text-slate-500">Refreshing dates…</p>}
        </>}
      </div>
      <div className={`${panel} space-y-4`}>
        <h2 className="text-xl font-bold text-[#12395B]">3. Choose a time</h2>
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-slate-600">{dateLabel(date)}{query.data && ` · ${timezone(query.data.timezone)}`}</p><button type="button" disabled={query.isFetching || calendar.isFetching} onClick={() => {setSelection("");void calendar.refetch();if(calendar.data && !calendar.isError)void query.refetch();}} className="text-sm font-semibold text-[#2F80ED] disabled:opacity-50">Refresh availability</button></div>
        {calendar.isError ? <p role="alert" className="text-sm text-red-700">Refresh availability to continue.</p> : calendar.isPending || query.isFetching ? <p role="status">Checking availability…</p> : query.isError ? <p role="alert" className="text-sm text-red-700">Unable to load available times. Please refresh availability.</p> : !slots.length ? <p role="status" className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No appointments available for this date. Choose another date.</p> : groups.map(group => {const items = slots.filter(s => {const h = Number(s.startTime.split(":")[0]); return h >= group.from && h < group.to;}); return items.length ? <div key={group.label} className="space-y-2"><h3 className="text-sm font-semibold text-slate-700">{group.label}</h3><div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{items.map(s => <button key={slotKey(s)} type="button" aria-pressed={selection === `${date}:${slotKey(s)}`} onClick={() => setSelection(`${date}:${slotKey(s)}`)} className={`rounded-xl border px-3 py-2 text-sm ${selection === `${date}:${slotKey(s)}` ? selectedClass : normalClass}`}>{timeLabel(s.startTime)}</button>)}</div></div> : null;})}
      </div>
      {selected && <div className={`${panel} space-y-3`} role="status"><h2 className="font-bold text-[#12395B]">Selected appointment</h2><p className="text-sm text-slate-700">{expert.name} · {dateLabel(date)} · {timeLabel(selected.startTime)} – {timeLabel(selected.endTime)}</p><p className="text-sm text-slate-500">{service.durationMinutes} minutes · ₹{Number(service.price).toLocaleString("en-IN")} · No slot reserved yet.</p><button type="button" disabled={!bookingEnabled || !canReserve || reserving || calendar.isFetching || !calendar.data?.bookingEnabled || !query.data?.bookingEnabled} onClick={()=>void reserve()} className="rounded-xl bg-[#2F80ED] px-4 py-2.5 text-sm font-semibold text-white disabled:bg-slate-200 disabled:text-slate-600">{reserving ? "Reserving…" : bookingEnabled ? "Continue to booking" : "Booking coming soon"}</button></div>}
    </>}
    </fieldset>
  </section>;
}
