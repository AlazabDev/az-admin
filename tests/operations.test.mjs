import test from "node:test";
import assert from "node:assert/strict";
import {operationsCenter,exactCount} from "../supabase/functions/az-admin-registry/operations-center.mjs";
import {createHandler} from "../supabase/functions/az-admin-registry/handler.mjs";
import {monitoringTotals} from "../src/features/monitoring/contract.ts";
import {readOllama} from "../supabase/functions/az-admin-registry/ai-providers.mjs";
const json=(status,body)=>Response.json(body,{status});
test("exact counts distinguish zero, unknown and more than one page without returning profiles",async()=>{
 const calls=[];
 const request=async(url,o)=>{calls.push({url,o});return new Response(null,{headers:{"content-range":"0-0/250"}})};
 const result=await exactCount(request,"https://fixture.invalid/",{},"adp_profiles");
 assert.equal(result.count,250);assert.equal(calls[0].o.method,"HEAD");assert.equal(calls[0].o.headers.Prefer,"count=exact");
 assert.equal((await exactCount(async()=>new Response(null,{headers:{"content-range":"*/0"}}),"",{},"databases")).count,0);
 assert.equal((await exactCount(async()=>new Response(null,{status:503}),"",{},"databases")).count,null);
 assert.equal((await exactCount(async()=>new Response(null,{headers:{"content-range":"0-0/*"}}),"",{},"databases")).count,null);
});
test("fixed operations inventory, projected domain hostname and storage metadata, no raw secret",async()=>{
 const calls=[];
 const input={identity:{owner:false},request:async(url,o)=>{calls.push(url);if(o.method==="HEAD")return new Response(null,{headers:{"content-range":"*/0"}});return Response.json([{id:"1",slug:"app",base_url:"https://example.com/path?secret=private",name_ar:"A",is_active:true,label:"store",provider:"R2",secret_prefix:"private",endpoint_url:"private",company_id:"organization",name:"branch",region:"eu"}]);},headers:{},base:"https://fixture.invalid/",json};
 const send=section=>operationsCenter({...input,body:{resource:"operations-center",action:"list",section}});
 const domain=await (await send("domains")).json();assert.equal(domain.rows[0].hostname,"example.com");assert.doesNotMatch(JSON.stringify(domain),/private|path/);
 const storage=await (await send("storage")).json();assert.equal(storage.objects.count,0);assert.doesNotMatch(JSON.stringify(storage),/private|secret_prefix|endpoint_url/);
 const org=await (await send("organizations")).json();assert.equal(org.rows[0].company_id,"organization");
 const overview=await (await send("overview")).json();assert.equal(overview.metrics.users.source,"public.adp_profiles");
 assert.equal((await send("arbitrary")).status,400);
 assert.equal((await operationsCenter({...input,body:{resource:"operations-center",action:"save",section:"storage"}})).status,400);
});
test("machine credential cannot read data or change registry; accepted schedule persists only fixed batch",async()=>{
 const key="a".repeat(64),calls=[];
 const handler=createHandler({projectUrl:"https://fixture.invalid",publishableKey:"pub",serviceKey:"service",schedulerKey:key,transport:async(url,o)=>{calls.push(url);if(url.includes("/rpc/")){assert.equal(JSON.parse(o.body).p_checks.length,9);return Response.json(9);}return new Response("",{status:503});}});
 const send=(body,k=key)=>handler(new Request("https://fixture.invalid",{method:"POST",headers:{"x-az-monitor-key":k},body:JSON.stringify(body)}));
 assert.equal((await send({resource:"monitoring-center",action:"scheduled-check"},"b".repeat(64))).status,403);
 assert.equal((await send({resource:"operations-center",action:"list",section:"overview"})).status,403);
 assert.equal((await send({resource:"monitoring-center",action:"list"})).status,403);
 assert.equal(calls.length,0);
 const accepted=await send({resource:"monitoring-center",action:"scheduled-check"});assert.equal(accepted.status,200);assert.deepEqual(await accepted.json(),{ok:true});
 assert.equal(calls.filter(u=>u.includes("/rest/v1/")).length,1);assert.ok(calls.some(u=>u.endsWith("/rpc/az_admin_monitor_record")));
});
test("monitoring partitions every target; stale and unavailable are unknown",()=>{
 const checked_at="2026-12-29T00:00:00Z";
 const row=(state,available=true)=>({available,last:{state,checked_at}});
 assert.deepEqual(monitoringTotals([row("healthy"),row("reachable"),row("access_required"),row("healthy",false)],"2026-12-29T00:10:00Z"),{healthy:1,reachable:1,attention:1,unknown:1});
 assert.deepEqual(monitoringTotals([row("healthy"),row("reachable")],"2026-12-29T00:16:00Z"),{healthy:0,reachable:0,attention:0,unknown:2});
});
test("Ollama bearer is scoped to fixed endpoint; conflicting config refuses to call",async()=>{
 let called=0;
 const transport=async(url,o)=>{called++;assert.equal(url,"https://ollama.alazab.com/api/tags");assert.equal(o.headers.Authorization,"Bearer token-fixture");return Response.json({models:[]});};
 const result=await readOllama({AZ_AI_OLLAMA_BEARER_TOKEN:"token-fixture"},transport);
 assert.equal(result.source.state,"available");
 const conflict=await readOllama({AZ_AI_OLLAMA_BEARER_TOKEN:"token-fixture",AZ_AI_OLLAMA_BASIC_AUTH:"dXNlcjpwYXNz"},transport);
 assert.equal(conflict.source.state,"not_configured");assert.equal(called,1);
});
