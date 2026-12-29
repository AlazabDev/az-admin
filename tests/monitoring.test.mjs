import test from "node:test";
import assert from "node:assert/strict";
import {gatherChecks,createMonitoringCenter} from "../supabase/functions/az-admin-registry/monitoring-center.mjs";
import {isStale} from "../src/features/monitoring/contract.ts";
const json=(status,body)=>Response.json(body,{status});
test("fixed probe destinations, actual response classification, no payload or credentials",async()=>{
 const calls=[];
 const rows=await gatherChecks({AZ_INTEGRATION_ELEVENLABS_KEY:"fixture-key"},async(url,opts)=>{
  calls.push(url);assert.equal(opts.redirect,"manual");
  if(url.includes("ollama"))return new Response("",{status:401});
  if(url.includes("n8n"))return Response.json({status:"ok"});
  if(url.includes("supcloud"))return Response.json({service:"supcloud",ok:true,database:true});
  if(url.includes("nextcloud")||url.includes("alazab.cloud"))return Response.json({installed:true,maintenance:true,needsDbUpgrade:false});
  if(url.includes("elevenlabs"))return Response.json({user_id:"secret-user",workspace_id:"private",subscription:{}});
  if(url.endsWith("/mcp"))return new Response("",{status:429});
  return new Response("private");
 });
 assert.equal(rows.length,9);assert.equal(new Set(calls).size,9);
 assert.equal(rows.find(r=>r.target_id==="n8n").state,"healthy");
 assert.equal(rows.find(r=>r.target_id==="nextcloud").state,"degraded");
 assert.equal(rows.find(r=>r.target_id==="ollama").state,"access_required");
 assert.equal(rows.find(r=>r.target_id==="mcp-gateway").state,"rate_limited");
 assert.equal(rows.find(r=>r.target_id==="cctv").state,"reachable");
 assert.doesNotMatch(JSON.stringify(rows),/private|secret-user|fixture-key/);
});
test("network failure stays unavailable; missing credentials are not downtime",async()=>{
 const rows=await gatherChecks({},async()=>{throw Error("private");});
 assert.equal(rows.find(r=>r.target_id==="n8n").state,"unavailable");
 assert.equal(rows.find(r=>r.target_id==="elevenlabs").state,"not_configured");
});
test("read-only admin, owner checks only, fixed read projection and partial failures",async()=>{
 const run=createMonitoringCenter(),calls=[];
 const input={identity:{owner:false},request:async(url,opts)=>{calls.push(url);if(url.includes("webhook_logs"))return new Response("",{status:503});if(url.includes("audit_logs"))return Response.json([{id:"a",table_name:"systems",action:"update",created_at:null,old_data:"private",actor_email:"private"}]);return Response.json([]);},headers:{},base:"https://fixture.invalid/",json,env:{},transport:async()=>{throw Error("unexpected");}};
 assert.equal((await run({...input,body:{resource:"monitoring-center",action:"check"}})).status,403);
 assert.equal((await run({...input,body:{resource:"monitoring-center",action:"list",url:"https://invalid"}})).status,400);
 assert.equal(calls.length,0);
 const r=await run({...input,body:{resource:"monitoring-center",action:"list"}});
 const d=await r.json();assert.equal(d.services.length,9);assert.equal(d.webhooks.available,false);assert.equal(d.audit.available,true);
 assert.equal(d.services.every(s=>s.last===null),true);assert.doesNotMatch(JSON.stringify(d),/private/);
});
test("owner concurrent checks persist one batch; database failure is explicit",async()=>{
 const run=createMonitoringCenter();let writes=0;
 const input={identity:{owner:true},body:{resource:"monitoring-center",action:"check"},request:async(url,opts)=>{if(url.includes("/rpc/")){writes++;const d=JSON.parse(opts.body);assert.equal(d.p_checks.length,9);return Response.json(9);}return Response.json([]);},headers:{},base:"https://fixture.invalid/",json,env:{},transport:async()=>new Response("",{status:503})};
 const responses=await Promise.all([run(input),run(input)]);assert.equal(writes,1);assert.ok(responses.every(r=>r.status===200));
 const failed=await createMonitoringCenter()({...input,request:async()=>new Response("",{status:503})});assert.equal(failed.status,503);
});
test("stale observations are never counted as recent",()=>{
 assert.equal(isStale("2026-12-29T00:00:00Z","2026-12-29T00:16:00Z"),true);
 assert.equal(isStale("2026-12-29T00:00:00Z","2026-12-29T00:10:00Z"),false);
 assert.equal(isStale("invalid","2026-12-29T00:10:00Z"),true);
});
