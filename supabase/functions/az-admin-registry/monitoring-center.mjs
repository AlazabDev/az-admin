import {checkServices,serviceTargets} from "../_shared/infrastructure.ts";
import {probe,targets} from "./integration-probes.ts";
const extra=targets.filter(t=>["elevenlabs","mcp-gateway","wai-mcp"].includes(t.id));
export const monitored=[...serviceTargets,...extra].map(t=>({id:t.id,name:t.name,url:t.url}));
const checkFields="id,target_id,state,http_status,duration_ms,checked_at";
const incidentFields="id,target_id,initial_state,last_state,opened_at,last_seen_at,closed_at,observations";
export async function gatherChecks(env,transport){
  const [infra,integrations]=await Promise.all([checkServices(transport),Promise.all(extra.map(t=>probe(t,env,transport)))]);
  return [...infra,...integrations].map(c=>({target_id:c.id,state:c.state,http_status:c.httpStatus,duration_ms:c.durationMs,checked_at:c.checkedAt}));
}
export function createMonitoringCenter(){
  let pending=null,until=0;
  return async function monitoringCenter({body,identity,request,headers,base,json,env,transport}){
    if(!["list","check","scheduled-check"].includes(body.action)||Object.keys(body).some(k=>!["resource","action"].includes(k)))return json(400,{error:"invalid"});
    if(body.action==="check"&&!identity.owner)return json(403,{error:"forbidden"});
    if(body.action==="scheduled-check"&&!identity.machine)return json(403,{error:"forbidden"});
    const read=async(table,select,order,limit=100,filter={})=>{
      try{
        const response=await request(base+table+"?"+new URLSearchParams({select,order,limit:String(limit+1),...filter}),{headers});
        if(!response.ok){await response.body?.cancel();return {available:false,rows:[],hasMore:false};}
        const rows=await response.json();
        if(!Array.isArray(rows))throw Error("invalid");
        return {available:true,rows:rows.slice(0,limit).map(row=>Object.fromEntries(select.split(",").map(k=>[k,row[k]??null]))),hasMore:rows.length>limit};
      }catch{return {available:false,rows:[],hasMore:false};}
    };
    if(body.action==="check"||body.action==="scheduled-check"){
      if(!pending||Date.now()>=until){
        until=Date.now()+60000;
        pending=(async()=>{
          const checks=await gatherChecks(env,transport);
          const saved=await request(base+"rpc/az_admin_monitor_record",{method:"POST",headers,body:JSON.stringify({p_checks:checks})});
          if(!saved.ok){await saved.body?.cancel();throw Error("unavailable");}
          await saved.body?.cancel();
        })();
      }
      try{await pending;}catch{pending=null;return json(503,{error:"unavailable"});}
      if(body.action==="scheduled-check")return json(200,{ok:true});
    }
    const [latest,history,open,closed,audit,webhooks]=await Promise.all([
      Promise.all(monitored.map(t=>read("az_admin_monitor_checks",checkFields,"checked_at.desc,id.desc",1,{target_id:"eq."+t.id}))),
      read("az_admin_monitor_checks",checkFields,"checked_at.desc,id.desc"),
      read("az_admin_monitor_incidents",incidentFields,"last_seen_at.desc,id.desc",100,{closed_at:"is.null"}),
      read("az_admin_monitor_incidents",incidentFields,"closed_at.desc,id.desc",100,{closed_at:"not.is.null"}),
      read("audit_logs","id,table_name,action,created_at","created_at.desc,id.desc"),
      read("webhook_logs","id,response_status,processing_time_ms,received_at,processed_at","received_at.desc,id.desc")
    ]);
    return json(200,{checkedAt:new Date().toISOString(),canCheck:identity.owner,services:monitored.map((t,i)=>({...t,available:latest[i].available,last:latest[i].rows[0]??null})),history,open,closed,audit,webhooks});
  };
}
