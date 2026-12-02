import ConsultationDelivery from "../components/appointments/ConsultationDelivery";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getCurrentMember } from "../services/memberService";
import { expertDetailsPath, getMemberAppointment, getAppointmentQuote, releaseAppointment, createAppointmentPayment, verifyAppointmentPayment, type AppointmentGatewayResponse, type AppointmentState } from "../services/expertService";

const panel="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const button="rounded-xl bg-[#2F80ED] px-4 py-2.5 text-sm font-semibold text-white disabled:bg-slate-200 disabled:text-slate-500";
const money=(value:string)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Number(value));
const dateLabel=(date:string)=>new Intl.DateTimeFormat("en-IN",{weekday:"short",day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));
const timeLabel=(time:string)=>{const [h,m]=time.split(":").map(Number);return `${h%12||12}:${String(m).padStart(2,"0")} ${h<12?"AM":"PM"}`;};
const errorMessage=(e:unknown)=>e instanceof Error?e.message:"Request could not be completed. Please refresh.";

// Use the same Razorpay SDK and Window type as MemberCheckoutPage.
let sdkLoading:Promise<void>|undefined;
function loadAppointmentRazorpay():Promise<void>{
  if(window.Razorpay)return Promise.resolve();
  if(!sdkLoading){sdkLoading=new Promise<void>((resolve,reject)=>{
    const script=document.createElement("script");script.src="https://checkout.razorpay.com/v1/checkout.js";
    script.onload=()=>window.Razorpay?resolve():reject(new Error("Secure checkout unavailable"));
    script.onerror=()=>reject(new Error("Unable to load secure payment checkout"));document.head.appendChild(script);
  }).catch(e=>{sdkLoading=undefined;throw e;});}
  return sdkLoading;
}
const paise=(v:string)=>Math.round(Number(v)*100);
export default function AppointmentCheckoutPage(){
  const {appointmentId}=useParams();
  const member=useQuery({queryKey:["current-member"],queryFn:getCurrentMember});
  const id=member.data?.id;
  if(member.isError) return <p role="alert" className={panel}>Unable to load your account.</p>;
  if(!id || !appointmentId) return <p role="status" className={panel}>Loading appointment…</p>;
  return <Checkout key={`${id}:${appointmentId}`} id={appointmentId} memberId={id}/>;
}

function Checkout({id,memberId}:{id:string;memberId:string}){
  const qc=useQueryClient(); const navigate=useNavigate();
  const state=useQuery({queryKey:["member-appointment",memberId,id],queryFn:()=>getMemberAppointment(id),staleTime:0,refetchOnMount:"always",refetchOnWindowFocus:true,refetchInterval:15000,retry:false});
  const appt=state.data;
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(timer);},[]);
  const remaining=appt?Math.max(0,appt.remainingSeconds-Math.max(0,Math.floor((now-state.dataUpdatedAt)/1000))):0;
  const held=appt?.status==="Held" && !appt.holdExpired && remaining>0;
  const [walletInput,setWalletInput]=useState("0.00");
  const [requested,setRequested]=useState("0.00");
  const [message,setMessage]=useState("");
  const [releasing,setReleasing]=useState(false);
  const releaseLock=useRef(false);
  const paymentLock=useRef(false);
  const [paying,setPaying]=useState(false);
  const [submitted,setSubmitted]=useState(false);
  const quote=useQuery({queryKey:["appointment-quote",memberId,id,requested],queryFn:()=>getAppointmentQuote(id,requested),enabled:!!held && !state.isError && !releasing && !submitted,staleTime:0,refetchOnMount:"always",refetchOnWindowFocus:true,retry:false});
  const base=useQuery({queryKey:["appointment-quote",memberId,id,"0.00"],queryFn:()=>getAppointmentQuote(id,"0.00"),enabled:!!held && !state.isError && !releasing && !submitted,staleTime:0,refetchOnWindowFocus:true,retry:false});
  const q=quote.data;
  const back=appt?expertDetailsPath(appt.service):"/explore/experts";
  const release=async()=>{
    if(paymentLock.current || submitted || releaseLock.current || !held || state.isError || state.isFetching) return;
    releaseLock.current=true;setReleasing(true);setMessage("");
    try{
      await releaseAppointment(id);
      await Promise.all([qc.invalidateQueries({queryKey:["member-current-appointment",memberId]}),qc.invalidateQueries({queryKey:["member-appointment",memberId,id]}),qc.invalidateQueries({queryKey:["member-expert-calendar",memberId]}),qc.invalidateQueries({queryKey:["member-expert-slots",memberId]})]);
      navigate(back,{replace:true});
    }catch(e){setMessage(errorMessage(e));await state.refetch();}
    finally{releaseLock.current=false;setReleasing(false);}
  };
  const applyWallet=(value:string)=>{
    if(paymentLock.current || submitted || releasing)return;
    if(!/^\d+(?:\.\d{1,2})?$/.test(value.trim()) || !Number.isFinite(Number(value))){setMessage("Enter a valid wallet amount with up to two decimal places.");return;}
    const normalized=Number(value).toFixed(2);
    setMessage("");setWalletInput(normalized);
    if(normalized===requested)void quote.refetch();else setRequested(normalized);
  };
  const maxWallet=base.data?Math.min(Number(base.data.backedWalletBalance),Number(base.data.amountPayable)):0;
  const gross=Number(base.data?.amountPayable??0);
  const usableMax=maxWallet<gross && gross-maxWallet<1?Math.max(0,gross-1):maxWallet;
  const walletMatches=/^\d+(?:\.\d{1,2})?$/.test(walletInput.trim()) && Number(walletInput).toFixed(2)===requested;
  const canPay=held && appt?.paymentEnabled===true && q?.paymentEnabled===true && !appt.doNotRetryPayment && !appt.manualReview && !appt.paymentId && !state.isError && !state.isFetching && !quote.isError && !quote.isFetching && !base.isError && !base.isFetching && walletMatches && !!q && paise(q.walletApplied)===paise(requested) && !releasing && !paying && !submitted;
  const canResume=appt?.status==="Payment Pending" && !appt.holdExpired && remaining>0 && appt.paymentEnabled===true && !appt.manualReview && !appt.paymentId && paise(appt.gatewayDue)>=100 && !state.isError && !state.isFetching && !paying && !releasing;
  const refreshPayment=async()=>{
    await Promise.all([state.refetch(),qc.invalidateQueries({queryKey:["member-current-appointment",memberId]}),qc.invalidateQueries({queryKey:["member-expert-calendar",memberId]}),qc.invalidateQueries({queryKey:["member-expert-slots",memberId]}),qc.invalidateQueries({queryKey:["my-wallet"]})]);
  };
  const pay=async(resume=false)=>{
    if((resume?!canResume:!canPay || !q) || paymentLock.current || releaseLock.current)return;
    paymentLock.current=true;setPaying(true);setMessage("");
    let initiated=false;let opened=false;
    try{
      if(resume || (q && paise(q.gatewayDue)>0))await loadAppointmentRazorpay();
      const freshState=await getMemberAppointment(id);
      if(!freshState || freshState.holdExpired || freshState.remainingSeconds<=0 || !freshState.paymentEnabled || freshState.manualReview || freshState.paymentId)throw new Error("Appointment is no longer payable. Refresh its status.");
      let fresh:{walletApplied:string;gatewayDue:string};
      let tender=requested;
      if(resume){
        if(freshState.status!=="Payment Pending" || !appt || paise(freshState.walletApplied)!==paise(appt.walletApplied) || paise(freshState.gatewayDue)!==paise(appt.gatewayDue))throw new Error("Payment state changed. Refresh status.");
        tender=freshState.walletApplied;fresh=freshState;
      }else{
        if(freshState.status!=="Held" || freshState.doNotRetryPayment || !q)throw new Error("Appointment is no longer payable. Refresh its status.");
        const updated=await getAppointmentQuote(id,requested);
        if(!updated.paymentEnabled || ["amountPayable","walletApplied","gatewayDue","netAmount","taxAmount","gstPercent"].some(key=>Number(updated[key as keyof typeof updated])!==Number(q[key as keyof typeof q]))) {
          await quote.refetch();await base.refetch();throw new Error("Your quote has changed. Review the updated amounts before paying.");
        }
        fresh=updated;
      }
      initiated=true;setSubmitted(true);
      const result=await createAppointmentPayment(id,tender);
      if(result?.appointmentId!==id)throw new Error("Unexpected payment response. Do not pay again.");
      if(result.status==="Confirmed" && result.success===true){await refreshPayment();return;}
      if(result.status!=="Payment Pending" || result.checkoutReady!==true || result.holdExpired || result.doNotRetryPayment || result.manualReview || result.paymentId || !result.paymentEnabled || result.currency!=="INR" || !result.orderId?.startsWith("order_") || !result.keyId?.startsWith("rzp_test_") || !Number.isSafeInteger(result.amountPaise) || result.amountPaise!==paise(fresh.gatewayDue) || (result.amountPaise ?? 0)<100 || paise(result.walletApplied)!==paise(fresh.walletApplied) || paise(result.gatewayDue)!==paise(fresh.gatewayDue))throw new Error(result.message||"Payment requires verification. Do not pay again.");
      // Revalidate the order immediately before opening the SDK. Only a fresh
      // create_checkout response, not the conservative GET flags, authorizes launch.
      const ready=await createAppointmentPayment(id,tender);
      if(ready?.appointmentId===id && ready.status==="Confirmed" && ready.success===true){await refreshPayment();return;}
      if(ready?.appointmentId!==id || ready.status!=="Payment Pending" || ready.checkoutReady!==true || ready.holdExpired || ready.doNotRetryPayment || ready.manualReview || ready.paymentId || !ready.paymentEnabled || ready.orderId!==result.orderId || ready.keyId!==result.keyId || ready.currency!=="INR" || ready.amountPaise!==result.amountPaise || paise(ready.walletApplied)!==paise(fresh.walletApplied) || paise(ready.gatewayDue)!==paise(fresh.gatewayDue) || !window.Razorpay)throw new Error("Order requires verification. Do not pay again.");
      let callbackStarted=false;
      const instance=new window.Razorpay({key:ready.keyId,amount:ready.amountPaise,currency:ready.currency,order_id:ready.orderId,name:"Club100",description:"Expert consultation",theme:{color:"#2F80ED"},
        handler:async(raw:unknown)=>{
          if(callbackStarted)return;callbackStarted=true;setPaying(true);
          try{
            const response=raw as AppointmentGatewayResponse;
            if(response?.razorpay_order_id!==ready.orderId || !response.razorpay_payment_id || !response.razorpay_signature)throw new Error("Payment response requires verification.");
            const verified=await verifyAppointmentPayment(id,response);
            if(verified?.appointmentId!==id || verified.status!=="Confirmed" || verified.success!==true)setMessage("Payment verification or reconciliation is pending. Do not pay again.");
          }catch{setMessage("Payment verification is pending. Do not pay again. Refresh status shortly.");}
          finally{await refreshPayment();paymentLock.current=false;setPaying(false);}
        },modal:{ondismiss:()=>{if(!callbackStarted){setMessage("Checkout closed. Resume payment only after the server checks the existing order.");void refreshPayment();paymentLock.current=false;setPaying(false);}}}});
      instance.on("payment.failed",()=>{setMessage("Payment attempt failed or is incomplete. Do not start another payment; close checkout and check status.");});
      instance.open();opened=true;void refreshPayment();
    }catch(e){setMessage(initiated?`${errorMessage(e)} Check status before any further action. Do not pay again.`:errorMessage(e));await refreshPayment();}
    finally{if(!opened){paymentLock.current=false;setPaying(false);}}
  };
  return <div className="mx-auto max-w-3xl space-y-4">
    <Link to={back} className="text-sm font-semibold text-[#2F80ED]">← Back to expert services</Link>
    <header><p className="text-xs font-bold uppercase tracking-wider text-[#2F80ED]">Book an Expert</p><h1 className="mt-2 text-3xl font-bold text-[#12395B]">{appt?.status==="Confirmed"?(appt.deliveryOutcome==="Completed"?"Consultation completed":appt.deliveryOutcome==="Member No-show"?"Consultation missed":"Appointment confirmed"):appt?.status==="Refund Pending"?"Appointment cancelled":appt?.status==="Refunded"?"Appointment refunded":"Appointment checkout"}</h1></header>
    {state.isError ? <div className={panel} role="alert">{errorMessage(state.error)} <button className="font-semibold text-[#2F80ED]" onClick={()=>void state.refetch()}>Retry</button></div> : !appt ? <p className={panel} role="status">Loading appointment…</p> : <>
      <AppointmentSummary appt={appt}/>
      {appt.status==="Confirmed" && <ConsultationDelivery key={id} id={id}/>}
      {held ? <>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status"><strong>Slot reserved · {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,"0")} remaining</strong><p>Your slot is temporarily held. {submitted?"Payment request submitted. Check status before any further action.":"No payment has been initiated."}</p></div>
        <section className={`${panel} space-y-4`}>
          <h2 className="text-xl font-bold text-[#12395B]">Payment summary</h2>
          {base.isError || quote.isError ? <p role="alert" className="text-sm text-red-700">{errorMessage(base.error??quote.error)} <button type="button" className="underline" onClick={()=>{void base.refetch();void quote.refetch();}}>Retry quote</button></p> : null}
          {q && !quote.isError && !quote.isFetching ? <><Line label="Consultation fee" value={money(q.netAmount)}/><Line label={`GST (${q.gstPercent}%)`} value={money(q.taxAmount)}/><div className="border-t border-slate-200 pt-3"><Line label="Total payable" value={money(q.amountPayable)} strong/></div></> : !quote.isError && <p role="status" className="text-sm text-slate-500">Calculating quote…</p>}
          {base.data && !base.isError && <div className="space-y-3 rounded-xl bg-slate-50 p-4"><Line label="Available eligible wallet balance" value={money(base.data.backedWalletBalance)} strong/><p className="text-xs text-slate-600">Corporate and referral credits eligible for this appointment. Applying a quote does not spend or reserve wallet funds.</p><label className="block text-sm font-semibold text-slate-700">Wallet amount (₹)<input type="text" inputMode="decimal" value={walletInput} onChange={e=>setWalletInput(e.target.value)} disabled={releasing||paying||submitted} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2"/></label><div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={releasing||paying||submitted||quote.isFetching||base.isFetching} onClick={()=>applyWallet(walletInput)}>Apply wallet amount</button><button type="button" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" disabled={releasing||paying||submitted||quote.isFetching||usableMax<=0} onClick={()=>applyWallet(usableMax.toFixed(2))}>Use maximum</button><button type="button" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" disabled={releasing||paying||submitted||quote.isFetching} onClick={()=>applyWallet("0.00")}>No wallet</button></div></div>}
          {q && !quote.isError && !quote.isFetching && <><Line label="Wallet applied" value={money(q.walletApplied)}/><Line label="Amount payable online" value={money(q.gatewayDue)} strong/></>}
          <button type="button" disabled={!canPay} onClick={()=>void pay()} className={`${button} w-full`}>{paying?"Processing payment…":submitted?"Payment status pending":q?paise(q.gatewayDue)===0?`Pay ${money(q.walletApplied)} with wallet`:`Pay ${money(q.gatewayDue)} online`:"Proceed to payment"}</button>{!walletMatches && <p className="text-xs text-slate-600">Apply the wallet amount before proceeding.</p>}{submitted && <button type="button" className="text-sm font-semibold text-[#2F80ED]" onClick={()=>void refreshPayment()}>Refresh payment status</button>}<p className="text-xs text-slate-500">Online payment is processed using Razorpay test mode in this local UAT.</p>
        </section>
        <button type="button" disabled={releasing||paying||submitted||state.isFetching} onClick={()=>void release()} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">{releasing?"Releasing…":"Cancel and release appointment"}</button>
      </> : <section className={`${panel} space-y-3`}><h2 className="text-lg font-bold text-[#12395B]">{appt.status==="Refund Pending"?"Refund pending":appt.status==="Refunded"?"Payment refunded":appt.status==="Review"?"Payment under review":appt.status==="Confirmed"?"Payment details":appt.status==="Ordering"||appt.status==="Payment Pending"?"Payment verification pending":appt.status==="Released"?"Appointment released":"Appointment hold expired"}</h2><p className="text-sm text-slate-600">{appt.status==="Review"||appt.status==="Ordering"||appt.status==="Payment Pending"?(appt.status==="Payment Pending" && !appt.holdExpired && remaining>0 && !appt.paymentId?"You can check and resume the existing order. If payment was already made, the server will verify it instead.":"Do not pay again or start a new appointment. Your existing payment must be verified or reconciled."):appt.status==="Confirmed"?"Your appointment payment is confirmed.":appt.status==="Refund Pending"?"Your appointment has been cancelled. Your refund is pending. Do not make another payment for this appointment.":appt.status==="Refunded"?"Your payment has been refunded to the original payment sources. You may book another appointment.":"Return to the service to select a new appointment."}</p>{(appt.status==="Confirmed"||appt.status==="Payment Pending"||appt.status==="Review"||appt.status==="Refund Pending"||appt.status==="Refunded") && <><Line label="Wallet applied" value={money(appt.walletApplied)}/><Line label="Online amount" value={money(appt.gatewayDue)}/></>}{appt.paymentId && <p className="break-all text-xs text-slate-500">Payment reference: {appt.paymentId}</p>}{appt.invoice && <p className="text-xs text-slate-500">Invoice: {appt.invoice}</p>}{appt.status==="Confirmed"?<div className="space-y-3"><p className="rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800" role="status">✓ Booking successful</p><Link to={back} className={`${button} inline-block`}>Book another appointment</Link><Link to="/my-appointments" className="ml-3 text-sm font-semibold text-[#2F80ED]">View My Appointments →</Link></div>:<div className="flex flex-wrap gap-2">{appt.status==="Payment Pending" && !appt.holdExpired && remaining>0 && !appt.paymentId && <button type="button" className={button} disabled={!canResume} onClick={()=>void pay(true)}>{paying?"Checking payment…":"Check and resume payment"}</button>}<button className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold" disabled={state.isFetching||paying} onClick={()=>void refreshPayment()}>Refresh status</button>{(appt.status==="Expired"||appt.status==="Released"||appt.status==="Refunded") && <Link to={back} className={`${button} inline-block`}>Choose another appointment</Link>}</div>}</section>}
      {message && appt.status!=="Confirmed" && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{message}</p>}
    </>}
  </div>;
}
function Line({label,value,strong=false}:{label:string;value:string;strong?:boolean}){return <div className={`flex items-center justify-between gap-3 text-sm ${strong?"font-bold text-[#12395B]":"text-slate-700"}`}><span>{label}</span><span>{value}</span></div>;}
function AppointmentSummary({appt}:{appt:AppointmentState}){return <section className={`${panel} space-y-2`}><h2 className="text-xl font-bold text-[#12395B]">{appt.serviceName}</h2><p className="text-sm text-slate-700">{appt.expertName} · {dateLabel(appt.date)}</p><p className="text-sm text-slate-600">{timeLabel(appt.startTime)} – {timeLabel(appt.endTime)} · {["Asia/Kolkata","Asia/Calcutta"].includes(appt.timezone)?"IST":appt.timezone}</p><p className="text-sm text-slate-600">{appt.durationMinutes} min · Online · One-on-one</p><p className="text-lg font-bold text-[#12395B]">{money(appt.amountPayable)}</p></section>;}
