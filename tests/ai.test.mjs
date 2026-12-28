import test from "node:test";
import assert from "node:assert/strict";
import {readEleven,readOllama,slots,createProviderInventory} from "../supabase/functions/az-admin-registry/ai-providers.mjs";
import {createHandler} from "../supabase/functions/az-admin-registry/handler.mjs";
const uid="00000000-0000-4000-8000-000000000001",key="fixture-key";
const env={AZ_AI_ELEVEN_PRIMARY_KEY:key};
const validAgent={agent_id:"agent_fixture",name:"Fixture",archived:false,voice_id:"fixturevoice",access_info:{email:"private"},prompt:"private"};
test("ElevenLabs fixed GET, scoped credential, projection and partial pagination",async()=>{
 const result=await readEleven(slots[0],env,async(url,o)=>{assert.equal(url,"https://api.elevenlabs.io/v1/convai/agents?page_size=100");assert.equal(o.method,"GET");assert.equal(o.redirect,"manual");assert.equal(o.headers["xi-api-key"],key);return Response.json({agents:[validAgent],has_more:true});});
 assert.equal(result.source.state,"partial");assert.equal(result.source.hasMore,true);assert.equal(result.items[0].id,"agent_fixture");assert.doesNotMatch(JSON.stringify(result),/private|fixture-key/);
});
test("missing ElevenLabs key skips request; auth and rate limits not healthy",async()=>{
 assert.equal((await readEleven(slots[0],{},async()=>{throw Error("no request")})).source.state,"not_configured");
 for(const [status,state] of [[401,"access_required"],[403,"access_required"],[429,"rate_limited"],[302,"redirected"],[503,"unavailable"]])assert.equal((await readEleven(slots[0],env,async()=>new Response("",{status}))).source.state,state);
});
test("Ollama fixed host, Basic auth only, installed model projection",async()=>{
 const r=await readOllama({AZ_AI_OLLAMA_BASIC_AUTH:"dXNlcjpwYXNz"},async(url,o)=>{assert.equal(url,"https://ollama.alazab.com/api/tags");assert.equal(o.headers.Authorization,"Basic dXNlcjpwYXNz");assert.equal(o.method,"GET");return Response.json({models:[{name:"test:4b",size:100,digest:"private",details:{family:"private"}}]});});
 assert.equal(r.source.state,"available");assert.equal(r.items[0].evidence,"installed");assert.doesNotMatch(JSON.stringify(r),/private|dXNlcj/);
});
test("malformed content and network failures remain unavailable or invalid",async()=>{
 assert.equal((await readOllama({},async()=>new Response("<html>"))).source.state,"invalid_response");
 assert.equal((await readOllama({},async()=>{throw Error("secret")})).source.state,"unavailable");
 assert.equal((await readEleven(slots[0],env,async()=>Response.json({agents:[]}))).source.state,"invalid_response");
});
test("provider requests coalesced and separate account keys",async()=>{
 let n=0;const load=createProviderInventory({...env,AZ_AI_ELEVEN_ART_KEY:"art-fixture"},async(url,o)=>{n++;if(url.includes("ollama"))return Response.json({models:[]});assert.ok([key,"art-fixture"].includes(o.headers["xi-api-key"]));return Response.json({agents:[validAgent],has_more:false});});
 const [a,b]=await Promise.all([load(),load()]);assert.deepEqual(a,b);assert.equal(n,3);assert.equal(a.agents.length,2);assert.notEqual(a.agents[0].source,a.agents[1].source);
});
function identity(roles){const n=Math.floor(Date.now()/1000);return {ok:true,data:{valid:true,claims:{iss:"https://auth.alazab.com",aud:"az-admin",app:"az-admin",sub:uid,jti:uid,roles,iat:n-1,nbf:n-1,exp:n+300}}};}
function setup(roles=["platform_admin"],rpcStatus=200){
 const calls=[];
 const handler=createHandler({projectUrl:"https://fixture.invalid",publishableKey:"public-fixture",serviceKey:"secret-fixture",aiEnv:env,transport:async(url,o)=>{
   calls.push({url,o});
   if(url.includes("portal-jwt"))return Response.json(identity(roles));
   if(url.includes("elevenlabs"))return Response.json({agents:[validAgent],has_more:false});
   if(url.includes("ollama"))return Response.json({models:[{name:"model:4b",size:100}]});
   if(url.includes("/rpc/"))return Response.json(rpcStatus===409?{code:"40001"}:{},{status:rpcStatus});
   if(url.includes("/azabot_agents?"))return Response.json([{id:uid,name:"Fixture",provider:"azure",agent_name:"fixture-agent",deployment:"gpt-fixture",is_active:true,system_prompt:"private",tools:["private"]}]);
   if(url.includes("/ai_settings?"))return Response.json([{id:1,provider:"azure",core_model:"gpt-fixture",default_agent:"fixture-agent",core_agent:"fixture-agent",auth_agent:"another-fixture",enabled:true,system_prompt:"private",endpoint:"private",openai_secret_name:"private"}]);
   return Response.json([]);
 }});
 return {calls,send:(body,token="a.b.c")=>handler(new Request("https://fixture.invalid",{method:"POST",headers:{authorization:"Bearer "+token},body:JSON.stringify({resource:"ai-center",...body})}))};
}
const fields={application_id:null,system_id:null,environment_id:null,project_id:null,model_source:"ollama",model_id:"model:4b"};
test("verified admin reads only approved columns; configured vs installed distinguished",async()=>{
 const {send,calls}=setup();const r=await send({action:"list"});assert.equal(r.status,200);const d=await r.json();assert.equal(d.canManage,false);assert.equal(d.agents.length,2);assert.equal(d.models.length,2);assert.equal(d.agentReferences.length,2);assert.equal(d.agentReferences.find(a=>a.id==="fixture-agent").registered,true);assert.equal(d.agentReferences.find(a=>a.id==="another-fixture").registered,false);assert.ok(d.models.some(m=>m.evidence==="configured"));assert.ok(d.models.some(m=>m.evidence==="installed"));assert.doesNotMatch(JSON.stringify(d),/private|secret-fixture|fixture-key/);assert.ok(calls.every(c=>!c.url.includes("system_prompt")&&!c.url.includes("secret_name")));
});
test("unauthorized or non-owner save rejected before provider reads",async()=>{
 const a=setup(["user"]);assert.equal((await a.send({action:"list"})).status,403);assert.equal(a.calls.length,1);
 const b=setup();assert.equal((await b.send({action:"save"})).status,403);assert.equal(b.calls.length,1);
 assert.equal((await b.send({action:"list"},"invalid")).status,401);
});
test("owner saves verified source and model only; rejects forged or credential fields",async()=>{
 const {send,calls}=setup(["platform_owner"],409);
 assert.equal((await send({action:"save",source:"azabot",agentId:uid,fields:{...fields,secret:"private"},expected:null})).status,400);
 assert.equal((await send({action:"save",source:"azabot",agentId:"unknown",fields,expected:null})).status,404);
 assert.equal((await send({action:"save",source:"azabot",agentId:uid,fields:{...fields,model_id:"unknown"},expected:null})).status,400);
 assert.equal((await send({action:"save",source:"azabot",agentId:uid,fields,expected:null})).status,409);
 assert.match(calls.at(-1).url,/rpc\/az_admin_ai_link_save$/);assert.equal(JSON.parse(calls.at(-1).o.body).p_model_id,"model:4b");
});
