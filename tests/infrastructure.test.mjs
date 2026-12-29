import test from "node:test";
import assert from "node:assert/strict";
import { checkServices,readFleetMetrics,readProjectInventory,parseAccessTokens,projectRegistryMatch,hostRegistryMatch,serviceTargets } from "../src/features/infrastructure/contract.ts";
const ref="bxuhcbfdoaflsgbxiqei";
const ref2="zrrffsjbfkphridqyais";
const snapshot=[{id:ref,name:"old",region:"eu-central-2",status:"ACTIVE_HEALTHY",observedAt:"2026-12-27",source:"connector_snapshot"},{id:ref2,name:"second",region:"us-east-1",status:"INACTIVE",observedAt:"2026-12-27",source:"connector_snapshot"}];
const goodMetrics="supcloud_accounts_total 24\nsupcloud_accounts_safe 20\nsupcloud_accounts_critical 4\nsupcloud_jobs_queued 0\nsupcloud_incidents_open 2\n";
test("fixed GET-only endpoints with no credentials or redirects",async()=>{
 const calls=[];
 const results=await checkServices(async(url,opts)=>{calls.push({url,opts});if(url.includes("supcloud"))return Response.json({service:"supcloud",ok:true,database:true,version:"6.0.0-alpha.2",secret:"never"});if(url.includes("n8n"))return Response.json({status:"ok"});if(url.includes("alazab.cloud"))return Response.json({installed:true,maintenance:false,needsDbUpgrade:false,versionstring:"32.0.15"});if(url.includes("ollama"))return new Response("",{status:401});if(url.includes("cctv"))return new Response("",{status:503});return new Response("<html>ok</html>")});
 assert.equal(calls.length,6);assert.deepEqual(calls.map(c=>c.url),serviceTargets.map(t=>t.url));assert.ok(calls.every(c=>c.opts.method==="GET"&&c.opts.redirect==="manual"&&Object.keys(c.opts.headers).length===0&&c.opts.cache==="no-store"));
 assert.deepEqual(results.map(r=>r.state),["healthy","healthy","healthy","access_required","reachable","unavailable"]);assert.equal(results[0].version,"6.0.0-alpha.2");assert.ok(!JSON.stringify(results).includes("never"));
});
test("reject login HTML masquerading as JSON health, redirects and timeout",async()=>{
 const results=await checkServices(async(url)=>{if(url.includes("supcloud"))return new Response("<html>login</html>");if(url.includes("n8n"))return new Response("",{status:302,headers:{location:"http://127.0.0.1/"}});if(url.includes("alazab.cloud"))return Response.json({installed:true,maintenance:true,needsDbUpgrade:false});if(url.includes("ollama"))throw new Error("timeout");return new Response("",{status:429});});
 assert.deepEqual(results.map(r=>r.state),["invalid_response","redirected","degraded","unavailable","rate_limited","rate_limited"]);
});
test("no token means no supplier request and preserves dated observation",async()=>{
 const no=async()=>{throw Error("unexpected request")};
 const data=await readProjectInventory(snapshot,undefined,no);assert.equal(data.state,"not_configured");assert.equal(data.liveCount,0);assert.deepEqual(data.projects,snapshot);
 assert.equal((await readFleetMetrics(undefined,no)).state,"not_configured");
 assert.equal(parseAccessTokens('["bad"]').invalid,true);
});
test("Management API read scope: known references only, no returned secret fields",async()=>{
 const calls=[];const result=await readProjectInventory(snapshot,'["fixture-token"]',async(url,opts)=>{calls.push({url,opts});return Response.json([{id:ref,name:"live name",region:"eu-central-2",status:"ACTIVE_HEALTHY",database:{password:"hidden"}},{id:ref2,name:"live second",region:"us-east-1",status:"INACTIVE"},{id:"aaaaaaaaaaaaaaaaaaaa",name:"unrelated",region:"x",status:"ACTIVE_HEALTHY"}])});
 assert.equal(result.state,"healthy");assert.equal(result.liveCount,2);assert.equal(calls[0].url,"https://api.supabase.com/v1/projects");assert.equal(calls[0].opts.method,"GET");assert.equal(calls[0].opts.redirect,"manual");assert.equal(result.projects[0].source,"management_api");assert.equal(result.projects[1].status,"INACTIVE");assert.ok(!JSON.stringify(result).includes("hidden")&&!JSON.stringify(result).includes("fixture-token")&&!JSON.stringify(result).includes("unrelated"));
});
test("partial source and unauthorized source do not promote old observations",async()=>{
 const result=await readProjectInventory(snapshot,'["first-test","second-test"]',async(_,opts)=>opts.headers.Authorization.includes("first")?Response.json([{id:ref,name:"live",region:"eu-central-2",status:"ACTIVE_HEALTHY"}]):new Response("",{status:403}));
 assert.equal(result.state,"partial");assert.equal(result.liveCount,1);assert.equal(result.projects[1].source,"connector_snapshot");
 const denied=await readProjectInventory(snapshot,'["fixture-token"]',async()=>new Response("",{status:401}));assert.equal(denied.state,"access_required");assert.equal(denied.liveCount,0);
});
test("SupCloud only parses five authorized numeric metrics; no raw text returned",async()=>{
 const response=await readFleetMetrics("fixture-token",async(url,opts)=>{assert.equal(url,"https://supcloud.alazab.com/metrics");assert.equal(opts.method,"GET");assert.equal(opts.headers.Authorization,"Bearer fixture-token");return new Response(goodMetrics+"unrelated_secret 100\n");});
 assert.equal(response.state,"healthy");assert.equal(Object.keys(response.values).length,5);assert.equal(response.values.supcloud_accounts_total,24);assert.equal(response.values.supcloud_jobs_queued,0);
 assert.equal((await readFleetMetrics("fixture-token",async()=>new Response(goodMetrics+"supcloud_accounts_total 25\n"))).state,"invalid_response");
 assert.equal((await readFleetMetrics("fixture-token",async()=>new Response("",{status:401}))).state,"access_required");
});
test("registry relationship exact code only, unavailable or partial are not false negatives",()=>{
 const project=snapshot[0];const base={resource:"databases",state:"available",source:"public.databases",hasMore:false,rows:[]};
 assert.equal(projectRegistryMatch(project,[]),"unknown");assert.equal(projectRegistryMatch(project,[{...base,state:"unavailable"}]),"unknown");
 assert.equal(projectRegistryMatch(project,[base]),"unmatched");assert.equal(projectRegistryMatch(project,[{...base,rows:[{code:project.id}]}]),"matched");
 assert.equal(projectRegistryMatch(project,[{...base,hasMore:true,rows:[{code:project.id}]}]),"unknown");
 assert.equal(projectRegistryMatch(project,[{...base,rows:[{code:project.id},{code:project.id}]}]),"ambiguous");
});

test("host matching uses exact documented identity without guessing aliases",()=>{
 const host={hostname:"az-oci-2",observedAt:"2026-12-26",service:"record",evidenceUrl:"https://alazab.com/az/"};
 const source={resource:"servers",state:"available",hasMore:false,rows:[{name:"az-oci2",hostname:null}]};
 assert.equal(hostRegistryMatch(host,[source]),"unmatched");
 assert.equal(hostRegistryMatch(host,[{...source,rows:[{name:"other",hostname:"AZ-OCI-2"}]}]),"matched");
 assert.equal(hostRegistryMatch(host,[{...source,state:"unavailable"}]),"unknown");
});
