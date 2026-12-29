import test from "node:test";
import assert from "node:assert/strict";
import { probe,targets,checkIntegrations,secretReferences } from "../supabase/functions/az-admin-registry/integration-probes.ts";
import { createHandler } from "../supabase/functions/az-admin-registry/handler.mjs";
const target=id=>targets.find(t=>t.id===id);
const uuid="00000000-0000-4000-8000-000000000001";
const identity=roles=>{const n=Math.floor(Date.now()/1000);return {ok:true,data:{valid:true,claims:{iss:"https://auth.alazab.com",aud:"az-admin",app:"az-admin",sub:uuid,jti:uuid,roles,iat:n-1,nbf:n-1,exp:n+300}}};};
function setup(roles=["platform_admin"],rpcStatus=200){
 const calls=[];
 const handler=createHandler({projectUrl:"https://fixture.invalid",publishableKey:"fixture-public",serviceKey:"fixture-secret",transport:async (url,options)=>{
   calls.push({url,options});
   if(url.includes("portal-jwt"))return Response.json(identity(roles));
   if(url.includes("/rpc/"))return Response.json(rpcStatus===409?{code:"40001"}:{},{status:rpcStatus});
   return Response.json([{id:uuid,target_id:"infisical",name:"Fixture",config:{value:"private"},payload:"secret-payload",url:"https://private.invalid",raw_body:"private",signature:"private"}]);
 }});
 return {calls,send:(body,token="a.b.c")=>handler(new Request("https://fixture.invalid",{method:"POST",headers:{authorization:"Bearer "+token},body:JSON.stringify({resource:"integration-center",...body})}))};
}
test("owner metadata only; provider secrets not exposed",async()=>{
 const {calls,send}=setup();
 const response=await send({action:"list"});
 assert.equal(response.status,200);const raw=await response.text();
 assert.doesNotMatch(raw,/private|secret-payload|signature|raw_body|infisical/);
 assert.ok(calls.slice(1).every(c=>!c.url.includes("app_secrets")&&!c.url.includes("config")&&!c.url.includes("payload")));
 assert.equal((await send({action:"save"})).status,403);
});
test("unauthorized and unverified never access database",async()=>{
 const a=setup(["user"]);assert.equal((await a.send({action:"list"})).status,403);assert.equal(a.calls.length,1);
 const b=setup();assert.equal((await b.send({action:"list"},"invalid")).status,401);assert.equal(b.calls.length,0);
});
test("owner settings exact allowlist, optimistic conflict, no arbitrary credentials or target",async()=>{
 const {calls,send}=setup(["platform_owner"],409);
 const fields={application_id:uuid,system_id:null,environment_id:null,project_id:null,owner_id:null};
 assert.equal((await send({action:"save",target:"https://private.invalid",fields,expected:null})).status,400);
 assert.equal((await send({action:"save",target:"n8n",fields:{...fields,secret:"no"},expected:null})).status,400);
 assert.equal((await send({action:"save",target:"n8n",fields,expected:null})).status,409);
 assert.match(calls.at(-1).url,/rpc\/az_admin_integration_save$/);
 assert.deepEqual(JSON.parse(calls.at(-1).options.body),{p_target:"n8n",p_application:uuid,p_system:null,p_environment:null,p_project:null,p_owner:null,p_expected:null});
});
test("MCP initialize only, no tool calls, fixed target, no redirect and no token disclosure",async()=>{
 const r=await probe(target("mcp-gateway"),{AZ_INTEGRATION_MCP_TOKEN:"fixture-token"},async(url,opts)=>{
   assert.equal(url,"https://mcp.alazab.com/mcp");assert.equal(opts.method,"POST");assert.equal(opts.redirect,"manual");assert.equal(opts.headers.Authorization,"Bearer fixture-token");assert.equal(JSON.parse(opts.body).method,"initialize");
   return Response.json({jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-03-26",serverInfo:{name:"fixture"},capabilities:{},secret:"private"}});
 });
 assert.equal(r.state,"healthy");assert.doesNotMatch(JSON.stringify(r),/fixture-token|private/);
});
test("MCP SSE initialize parsed without waiting for stream closure",async()=>{
 const result=await probe(target("wai-mcp"),{},async()=>new Response("data: "+JSON.stringify({jsonrpc:"2.0",id:1,result:{protocolVersion:"2025-03-26",serverInfo:{name:"fixture"},capabilities:{}}})+"\n\n",{headers:{"Content-Type":"text/event-stream"}}));
 assert.equal(result.state,"healthy");
});
test("health check errors do not become green",async()=>{
 for(const [status,state] of [[401,"access_required"],[403,"access_required"],[429,"rate_limited"],[302,"redirected"],[503,"unavailable"]]){
   assert.equal((await probe(target("mcp-gateway"),{},async()=>new Response("",{status}))).state,state);
 }
 assert.equal((await probe(target("n8n"),{},async()=>new Response("<html>"))).state,"invalid_response");
 assert.equal((await probe(target("n8n"),{},async()=>{throw Error("secret-token")})).state,"unavailable");
 assert.equal((await probe(target("mcp-gateway"),{},async()=>Response.json({jsonrpc:"2.0",id:1,error:{code:-1}}))).state,"invalid_response");
});
test("ElevenLabs read-only verification, absent key no call, only owner section checks vault",async()=>{
 const absent=await probe(target("elevenlabs"),{},async()=>{throw Error("should never call")});assert.equal(absent.state,"not_configured");
 const good=await probe(target("elevenlabs"),{AZ_INTEGRATION_ELEVENLABS_KEY:"fixture-token"},async(url,opts)=>{
   assert.equal(url,"https://api.elevenlabs.io/v1/user");assert.equal(opts.headers["xi-api-key"],"fixture-token");
   return Response.json({user_id:"fixture",workspace_id:"fixture",subscription:{},email:"private"});
 });
 assert.equal(good.state,"healthy");assert.doesNotMatch(JSON.stringify(good),/private|fixture-token/);
 const rows=await checkIntegrations("integrations",{},async()=>new Response("",{status:401}));
 assert.ok(rows.every(r=>r.id!=="infisical"));
 assert.doesNotMatch(JSON.stringify(secretReferences({AZ_INTEGRATION_MCP_TOKEN:"fixture-token"})),/fixture-token/);
});
test("only Edge observations enter durable history; client forged fields ignored",async()=>{
 const calls=[];
 const handler=createHandler({projectUrl:"https://fixture.invalid",publishableKey:"fixture-public",serviceKey:"fixture-secret",transport:async(url,options)=>{
   calls.push({url,options});
   if(url.includes("portal-jwt"))return Response.json(identity(["platform_admin"]));
   if(url==="https://n8n.alazab.com/healthz/readiness")return Response.json({status:"ok",secret:"private"});
   if(url.includes("az_admin_integration_checks")&&options.method==="POST")return new Response(null,{status:201});
   if(url.includes("az_admin_integration_checks"))return Response.json([{target_id:"n8n",state:"healthy",http_status:200,duration_ms:1,checked_at:"2026-12-28T00:00:00Z",payload:"private"}]);
   throw Error("unexpected");
 }});
 const request=new Request("https://fixture.invalid",{method:"POST",headers:{authorization:"Bearer a.b.c"},body:JSON.stringify({resource:"integration-center",action:"check",section:"api-gateway",state:"forged",url:"https://private.invalid",secret:"private"})});
 const response=await handler(request);assert.equal(response.status,200);const data=await response.json();assert.equal(data.historySaved,true);assert.equal(data.checks[0].state,"healthy");
 const inserted=JSON.parse(calls.find(c=>c.url.includes("az_admin_integration_checks")&&c.options.method==="POST").options.body);
 assert.equal(inserted.find(r=>r.target_id==="n8n").state,"healthy");assert.equal(inserted.find(r=>r.target_id==="elevenlabs").state,"not_configured");assert.doesNotMatch(JSON.stringify(inserted),/private|forged/);
 assert.doesNotMatch(JSON.stringify(data),/private|forged/);
});
test("ordinary admins cannot check secret store or read reference names",async()=>{
 const {calls,send}=setup();
 assert.equal((await send({action:"check",section:"secrets"})).status,403);assert.equal(calls.length,1);
});
