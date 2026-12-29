import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
const origin = "http://localhost:3100";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "localhost", "--port", "3100"], {env:{...process.env,AZ_ADMIN_ORIGIN:origin,NEXT_TELEMETRY_DISABLED:"1"},stdio:"inherit"});
const get = (path, options={}) => fetch(origin+path,{redirect:"manual",...options});
try {
  let ready = false;
  for(let i=0;i<40;i++){try{if((await get("/signin")).status===200){ready=true;break;}}catch{}await delay(500);}
  assert.ok(ready,"server started");
  for (const path of ["/","/users","/roles","/permissions","/sessions","/secrets","/applications","/projects","/infrastructure","/integrations","/api-gateway","/mcp","/webhooks","/agents","/models","/organizations","/domains","/storage","/settings","/monitoring","/notifications","/audit-logs","/servers","/services","/databases","/environments","/data-sources","/lab/profile"]) {
    const response=await get(path);
    assert.ok([302,303,307,308,404].includes(response.status),path+" must not be publicly accessible");
    if(response.status!==404) assert.match(response.headers.get("location")||"",/\/signin/);
  }
  assert.equal((await get("/api/auth/session")).status,401);
  assert.equal((await get("/api/infrastructure")).status,401);
  assert.equal((await get("/api/infrastructure",{method:"POST",headers:{origin}})).status,405);
  assert.equal((await get("/api/integrations")).status,401);
  assert.equal((await get("/api/integrations?section=secrets")).status,401);
  assert.equal((await get("/api/integrations",{method:"POST",headers:{origin}})).status,401);
  assert.equal((await get("/api/integrations",{method:"POST",headers:{origin:"https://other.invalid"}})).status,403);
  assert.equal((await get("/api/ai")).status,401);
  assert.equal((await get("/api/ai",{method:"POST",headers:{origin}})).status,401);
  assert.equal((await get("/api/ai",{method:"POST",headers:{origin:"https://other.invalid"}})).status,403);
  assert.equal((await get("/api/monitoring")).status,401);
  assert.equal((await get("/api/monitoring",{method:"POST",headers:{origin}})).status,401);
  assert.equal((await get("/api/monitoring",{method:"POST",headers:{origin:"https://other.invalid"}})).status,403);
  const registryBody=JSON.stringify({resource:"services",action:"list"});
  assert.equal((await get("/api/registry",{method:"POST",headers:{origin,"content-type":"application/json"},body:registryBody})).status,401);
  assert.equal((await get("/api/registry",{method:"POST",headers:{origin:"https://other.invalid","content-type":"application/json"},body:registryBody})).status,403);
  const cross=await get("/api/auth/session",{method:"POST",headers:{origin:"https://other.invalid","content-type":"application/json"},body:'{"token":"a.b.c","confirm":true}'});
  assert.equal(cross.status,403);assert.equal(cross.headers.get("set-cookie"),null);
  const bad=await get("/api/auth/session",{method:"POST",headers:{origin,"content-type":"application/json"},body:'{"token":"invalid","confirm":true}'});
  assert.equal(bad.status,401);assert.equal(bad.headers.get("set-cookie"),null);
  assert.equal((await get("/api/auth/logout",{method:"POST",headers:{origin:"https://other.invalid"}})).status,403);
  const logout=await get("/api/auth/logout",{method:"POST",headers:{origin}});
  assert.equal(logout.status,303);assert.match(logout.headers.get("set-cookie")||"",/Max-Age=0/i);
  const signup=await get("/signup");assert.match(signup.headers.get("location")||"",/\/signin/);
  console.log("Auth HTTP smoke PASS — protected pages, session denial, cross-origin denial, logout, signup redirect");
} finally { server.kill("SIGTERM"); }

