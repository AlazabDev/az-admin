export const monitoringSections=["monitoring","notifications","audit-logs"] as const;
export type MonitoringSection=typeof monitoringSections[number];
export const isMonitoringSection=(s:string):s is MonitoringSection=>monitoringSections.some(x=>x===s);
export type Check={id:number;target_id:string;state:string;http_status:number|null;duration_ms:number;checked_at:string};
export type Incident={id:number;target_id:string;initial_state:string;last_state:string;opened_at:string;last_seen_at:string;closed_at:string|null;observations:number};
export type Rows<T>={available:boolean;rows:T[];hasMore:boolean};
export type Snapshot={
 checkedAt:string;canCheck:boolean;
 services:{id:string;name:string;url:string;available:boolean;last:Check|null}[];
 history:Rows<Check>;open:Rows<Incident>;closed:Rows<Incident>;
 audit:Rows<{id:string;table_name:string|null;action:string|null;created_at:string|null}>;
 webhooks:Rows<{id:number;response_status:number|null;processing_time_ms:number|null;received_at:string|null;processed_at:string|null}>;
};
export const isStale=(checkedAt:string,now:string)=>{
 const age=Date.parse(now)-Date.parse(checkedAt);
 return !Number.isFinite(age)||age< -60_000||age>15*60*1000;
};
export function monitoringTotals(services:Snapshot["services"],now:string){
 const totals={healthy:0,reachable:0,attention:0,unknown:0};
 for(const s of services){
  if(!s.available||!s.last||isStale(s.last.checked_at,now)){totals.unknown++;continue;}
  if(s.last.state==="healthy")totals.healthy++;
  else if(s.last.state==="reachable")totals.reachable++;
  else totals.attention++;
 }
 return totals;
}
export const statusClass=(state:string)=>["healthy","reachable"].includes(state)?"bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300":["unavailable","degraded","invalid_response"].includes(state)?"bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300":"bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300";
