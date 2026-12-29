// Intended for an approved systemd timer/cron, not a GitHub schedule on main.
const key=process.env.AZ_MONITOR_SCHEDULER_KEY;
const apiKey=process.env.AZ_AUTH_PUBLISHABLE_KEY;
if(!/^[a-f0-9]{64}$/.test(key??"")||!apiKey?.startsWith("sb_publishable_")){console.error("Missing scheduler configuration");process.exit(1);}
try{
 const r=await fetch("https://bxuhcbfdoaflsgbxiqei.supabase.co/functions/v1/az-admin-registry",{method:"POST",headers:{apikey:apiKey,"x-az-monitor-key":key,"Content-Type":"application/json"},body:JSON.stringify({resource:"monitoring-center",action:"scheduled-check"}),redirect:"error",signal:AbortSignal.timeout(35000)});
 if(!r.ok||(await r.json())?.ok!==true)throw Error("check failed");
 console.log("Monitoring batch accepted");
}catch{console.error("Monitoring batch not accepted");process.exit(1);}
