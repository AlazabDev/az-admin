export async function callRegistry(body:Record<string,unknown>){
  try{
    const res=await fetch("/api/registry",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});
    const payload=await res.json();
    return {ok:res.ok,payload};
  }catch{return {ok:false,payload:{error:"unavailable"}};}
}
