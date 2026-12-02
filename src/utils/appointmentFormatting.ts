export const appointmentDateLabel=(date:string)=>new Intl.DateTimeFormat("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));
export const appointmentTimeLabel=(time:string)=>{if(!time)return "Time not set";const [h,m]=time.split(":").map(Number);return `${h%12||12}:${String(m).padStart(2,"0")} ${h<12?"AM":"PM"}`;};
export const appointmentTimezoneLabel=(timezone:string)=>["Asia/Calcutta","Asia/Kolkata"].includes(timezone)?"IST":timezone;
