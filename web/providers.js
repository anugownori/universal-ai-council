import { normalizeCustomBase, normalizeCustomApp, validCustomModel, customRequest } from "./custom-provider.mjs";

const catalog = {
 openai:["ChatGPT / OpenAI","https://platform.openai.com/api-keys","https://chatgpt.com/"],
 anthropic:["Claude / Anthropic","https://console.anthropic.com/settings/keys","https://claude.ai/"],
 gemini:["Google Gemini","https://aistudio.google.com/apikey","https://gemini.google.com/"],
 xai:["Grok / xAI","https://console.x.ai/","https://grok.com/"],
 deepseek:["DeepSeek","https://platform.deepseek.com/api_keys","https://chat.deepseek.com/"],
 mistral:["Mistral / Le Chat","https://console.mistral.ai/","https://chat.mistral.ai/"],
 groq:["Groq","https://console.groq.com/keys","https://console.groq.com/"],
 openrouter:["OpenRouter (multiple AI providers)","https://openrouter.ai/keys","https://openrouter.ai/"],
 qwen:["Qwen / Alibaba Cloud","https://modelstudio.console.alibabacloud.com/","https://chat.qwen.ai/"],
 together:["Together AI","https://api.together.ai/settings/api-keys","https://www.together.ai/"],
 cerebras:["Cerebras","https://cloud.cerebras.ai/","https://cloud.cerebras.ai/"]
};
const cloudKeys=new Map();
let profileState=null,saveQueue=Promise.resolve(),busyAccount=false,connectionEpoch=0,pendingOAuth=null;
const te=new TextEncoder(),td=new TextDecoder(),bytes=n=>crypto.getRandomValues(new Uint8Array(n));
const b64=data=>btoa(Array.from(new Uint8Array(data),n=>String.fromCharCode(n)).join(""));
const un64=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const url64=data=>b64(data).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
const profileKey=name=>"council-profile-v2:"+name;
const running=()=>Object.values(store.projects).some(p=>Object.values(p.tasks).some(t=>t.status==="running"));
function cleanConnections(){
 for(const [k,m] of Object.entries(store.models))if(!Object.hasOwn(urls,k))m.enabled=false;
 for(const p of Object.values(store.projects))for(const t of Object.values(p.tasks))if(t.status==="running"){t.status="paused";t.busy={};}
}
cleanConnections();
async function derive(password,salt){
 const material=await crypto.subtle.importKey("raw",te.encode(password),"PBKDF2",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:600000},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function encryptedSave(profile,snapshot){
 const iv=bytes(12),cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:te.encode(profile.name)},profile.key,te.encode(snapshot));
 localStorage.setItem(profileKey(profile.name),JSON.stringify({v:2,salt:b64(profile.salt),iv:b64(iv),data:b64(cipher)}));
}
function saveWorkspace(){
 const snapshot=JSON.stringify(store);
 if(!profileState){localStorage.setItem(storageKey,snapshot);return;}
 const profile=profileState;
 saveQueue=saveQueue.catch(()=>{}).then(()=>encryptedSave(profile,snapshot));
 saveQueue.catch(()=>toast("Profile save failed; export your workspace."));
}
function freshWorkspace(name){return {name,audit:[],models:Object.fromEntries(Object.keys(urls).map(k=>[k,model()])),projects:{personal:blank("Personal")}};}
function accountPanel(){
 popup("Council account · this device",profileState?
 "<p>Signed in locally as <b>"+esc(profileState.name)+"</b>. Workspace encrypted at rest. Cloud keys are not saved.</p>"+btn("profileout","log-out","Sign out and lock","primary"):
 '<p>Create or unlock a password-protected workspace on this browser. Guest projects stay separate. No cloud sync or password recovery.</p><label for=profileName>Username</label><input id=profileName autocomplete=username maxlength=40 placeholder="Username"><label for=profilePassword>Password</label><input id=profilePassword type=password autocomplete=current-password placeholder="At least 12 characters">'+row(btn("profilelogin","user","Sign in","primary")+btn("profilecreate","plus","Create account"))+"<p>Use Connected AIs to authorize individual providers.</p>");
}
async function accountAction(action){
 if(busyAccount)return;
 if(running())throw Error("Pause or finish running tasks before switching accounts.");
 busyAccount=true;
 try{
  if(action==="profileout"){
   await saveQueue;profileState=null;store=JSON.parse(localStorage.getItem(storageKey)||"null")||freshWorkspace("");
  }else{
   const name=$("profileName").value.trim().toLowerCase(),password=$("profilePassword").value;
   if(!/^[a-z0-9_.-]{3,40}$/.test(name)||password.length<12||password.length>256)throw Error("Use a 3–40 character username and a 12–256 character password.");
   $("profilePassword").value="";
   const raw=localStorage.getItem(profileKey(name));
   if(action==="profilecreate"){
    if(raw)throw Error("This username already exists on this device.");
    const salt=bytes(16),key=await derive(password,salt),next={name,key,salt},nextStore=freshWorkspace(name);
    await encryptedSave(next,JSON.stringify(nextStore));profileState=next;store=nextStore;
   }else{
    if(!raw)throw Error("No local account found with that username.");
    try{
     const record=JSON.parse(raw),salt=un64(record.salt),key=await derive(password,salt);
     const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(record.iv),additionalData:te.encode(name)},key,un64(record.data));
     const nextStore=JSON.parse(td.decode(clear));if(!nextStore.projects||!nextStore.models)throw Error("Invalid workspace");
     profileState={name,key,salt};store=nextStore;
    }catch{throw Error("Wrong password or damaged local profile.");}
   }
  }
  connectionEpoch++;cloudKeys.clear();pendingOAuth=null;cleanConnections();pid="";reset();$("modal").close();await refresh();
  toast(profileState?"Local account unlocked":"Signed out; guest workspace restored");
 }finally{busyAccount=false;}
}

function customDefinitions(){return store.customProviders||(store.customProviders={});}
function customModelKey(id,modelId){return id+"/"+modelId;}
function customLabel(k){const id=k?.split("/")[0],c=store?.customProviders?.[id];return c?c.name+" · "+k.slice(id.length+1):null;}
function customCards(){
 return Object.entries(customDefinitions()).map(([id,c])=>{
  const k=customModelKey(id,c.modelId),m=store.models[k],authorized=cloudKeys.has(k);
  let link="";try{const url=normalizeCustomApp(c.app||"");if(url)link=' <a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Open app</a>';}catch{}
  return '<div class=panel><b>'+esc(c.name)+'</b><small>'+esc(c.modelId)+' · '+(authorized?(m?.enabled?"Enabled":"Disabled"):"Reconnect required")+'</small><small>'+esc(c.base)+'</small>'+row(btn("customedit:"+id,"plug",authorized?"Edit / reconnect":"Reconnect")+link)+ (m?btn("agent:"+k,"orbit","Manage Council membership"):"")+btn("customremove:"+id,"trash","Remove custom AI")+'</div>';
 }).join("");
}
function customSetup(id="",draft={},models=[]){
 const old=Object.hasOwn(customDefinitions(),id)?customDefinitions()[id]:null;
 const c={name:"",app:"",base:"",modelId:"",...(old||{}),...draft};
 const activeId=old?id:"new";
 popup(old?"Edit custom AI":"Add custom AI",
 '<p>Connect a new AI that is not in the catalog. Use the provider’s official OpenAI-compatible API base URL and model ID, not its consumer chat webpage. Requests go directly from your browser to that API; it must allow browser CORS access.</p>'+
 '<input type=hidden id=customId value="'+esc(activeId)+'"><label for=customName>AI / provider name</label><input id=customName maxlength=80 placeholder="My new AI" value="'+esc(c.name)+'">'+
 '<label for=customApp>Official app website (optional)</label><input id=customApp maxlength=500 placeholder="https://example.com" value="'+esc(c.app)+'">'+
 '<label for=customBase>API base URL</label><input id=customBase maxlength=500 placeholder="https://api.example.com/v1" value="'+esc(c.base)+'">'+
 '<label for=customKey>API key (leave blank only for APIs without authentication)</label><input id=customKey type=password autocomplete=off maxlength=2048 placeholder="Provider API key">'+
 '<label for=customModel>Model ID</label><input id=customModel list=customModels maxlength=180 placeholder="Enter exact model ID" value="'+esc(c.modelId)+'"><datalist id=customModels>'+models.map(m=>'<option value="'+esc(m)+'"></option>').join("")+'</datalist>'+
 row(btn("customdiscover","search","Discover models")+btn("customsave","plus","Test & connect","primary"))+
 '<small>Test & connect sends one short test prompt; provider charges may apply. The API key is never saved. Models that require different API formats or consumer-app-only login are not supported by this connector.</small>'+btn("connect","arrow-left","All providers"));
 $("customKey").value=draft.key??(old?cloudKeys.get(customModelKey(id,old.modelId))||"":"");
}
let customBusy=false;
async function customConnect(discover){
 if(customBusy)return;
 const id=$("customId").value,epoch=connectionEpoch,form=$("customBase"),name=$("customName").value.trim(),app=normalizeCustomApp($("customApp").value),base=normalizeCustomBase(form.value),modelId=$("customModel").value.trim(),key=$("customKey").value.trim();
 if(!name||name.length>80)throw Error("Enter the provider name.");
 if(!discover&&!validCustomModel(modelId))throw Error("Enter a valid model ID, or discover models first.");
 if(!discover&&running())throw Error("Pause or finish running tasks before changing connections.");
 if(!confirm((discover?"Request the model catalog from ":"Send a short test prompt to ")+base+"? Your API key, if provided, will be sent to this exact provider."+(discover?"":" Charges may apply.")))return;
 customBusy=true;
 try{
  $("error").textContent=discover?"Discovering models…":"Testing real chat response…";
  const result=await customRequest({base,key,action:discover?"models":"chat",model:modelId,prompt:"Reply with a brief acknowledgement.",maxTokens:32});
  if(epoch!==connectionEpoch||!$("modal").open||$("customBase")!==form)return;
  if(discover){customSetup(id,{name,app,base,modelId,key},result.models);$("error").textContent=result.models.length?"Models found. Select or type a model ID.":"No models returned. Enter the model ID manually.";return;}
  if(running())throw Error("A task is running. Pause it before changing connections.");
  const defs=customDefinitions(),existing=Object.hasOwn(defs,id)?defs[id]:null;
  const newId=existing?id:"custom-"+crypto.randomUUID(),k=customModelKey(newId,modelId);
  if(existing&&existing.modelId!==modelId){const old=customModelKey(id,existing.modelId);cloudKeys.delete(old);delete store.models[old];}
  defs[newId]={name,app,base,modelId};cloudKeys.set(k,key);store.models[k]=store.models[k]||model();store.models[k].enabled=true;
  leader=direct="";persist();await refresh();providerPanel();toast("Custom AI tested and enabled");
 }finally{customBusy=false;}
}
async function customRemove(id){
 if(!Object.hasOwn(customDefinitions(),id))throw Error("Unknown custom AI.");
 if(running())throw Error("Pause or finish running tasks before removing a connection.");
 if(!confirm("Remove this custom AI? Previous task records are retained."))return;
 const k=customModelKey(id,customDefinitions()[id].modelId);cloudKeys.delete(k);delete store.models[k];delete customDefinitions()[id];
 leader=direct="";persist();await refresh();providerPanel();toast("Custom AI removed");
}

function providerPanel(){
 const local=Object.keys(urls).map(k=>d.models[k]?btn("agent:"+k,"orbit",label(k)+" · "+(d.models[k].enabled?"Enabled":"Disabled")):btn("enable:"+k,"plus","Add "+label(k))).join("");
 const cards=Object.entries(catalog).map(([id,[name,keys,app]])=>{
  const connected=Object.keys(store.models).filter(k=>k.startsWith(id+"/"));
  return '<div class=panel><b>'+esc(name)+'</b><small>'+(connected.some(k=>cloudKeys.has(k))?"API authorized in this tab":"Not authorized in this tab")+'</small>'+connected.map(k=>btn("agent:"+k,"orbit",label(k)+" · "+(cloudKeys.has(k)?(store.models[k].enabled?"Enabled":"Disabled"):"Reconnect"))).join("")+row(btn("provider:"+id,"plug","Connect API")+'<a href="'+app+'" target="_blank" rel="noopener noreferrer">Open official app</a>')+'</div>';
 }).join("");
 popup("Connected AIs",'<p>Choose which models join your Council. Local models are free to run; cloud API calls may cost money. Consumer-app sign-in alone does not grant API access. Private mode uses local models only.</p><h4>Custom AIs</h4>'+btn("customnew","plus","Add custom AI","primary")+customCards()+'<h4>On-device models</h4>'+local+'<h4>Cloud AI providers</h4>'+cards+'<div class=panel><b>Perplexity / Microsoft Copilot / GitHub Copilot</b><p>Perplexity models may be available through OpenRouter. Copilot consumer-login connectors are not configured.</p><a href="https://www.perplexity.ai/" target="_blank" rel="noopener noreferrer">Perplexity</a> · <a href="https://copilot.microsoft.com/" target="_blank" rel="noopener noreferrer">Microsoft Copilot</a> · <a href="https://github.com/copilot" target="_blank" rel="noopener noreferrer">GitHub Copilot</a></div>');
}
function providerSetup(id,key="",models=[]){
 const item=catalog[id];if(!item)throw Error("Unknown provider");
 const options=models.map(m=>'<option value="'+esc(m)+'"></option>').join("");
 popup("Connect "+item[0],'<p>Your API key travels through this site’s HTTPS relay only to the chosen provider. It is held in this tab’s memory, never in project history or local storage.</p><p><a href="'+item[1]+'" target="_blank" rel="noopener noreferrer">Sign in / manage API keys at '+esc(item[0])+'</a></p>'+(id==="openrouter"?btn("oauthstart","user","Authorize with OpenRouter (no key copy)"):"")+'<label for=providerKey>API key</label><input id=providerKey type=password autocomplete=off placeholder="Provider API key"><input type=hidden id=providerId value="'+id+'"><label for=providerModel>Model ID</label><input id=providerModel list=availableModels placeholder="Discover or enter a model ID" maxlength=180><datalist id=availableModels>'+options+'</datalist>'+row(btn("discovercloud:"+id,"search","Verify key & list models")+btn("addcloud:"+id,"plus","Connect model","primary"))+'<p><small>Discovery verifies credentials, not inference. Some listed models may not support chat.</small></p>'+btn("connect","arrow-left","All providers"));
 $("providerKey").value=key;
}
async function relay(payload){
 const response=await fetch("/api/council",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),cache:"no-store",credentials:"same-origin"});
 const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result.error||"Provider connection unavailable ("+response.status+")");return result;
}
async function connectCloud(id,discover){
 if(!catalog[id])throw Error("Unknown provider");
 const key=$("providerKey").value.trim(),name=$("providerModel").value.trim(),epoch=connectionEpoch,modal=$("modal");
 if(!key)throw Error("Enter your provider API key first.");
 if(!discover&&!/^[\w./:@~+-]{1,180}$/.test(name))throw Error("Choose or enter a valid model ID.");
 $("error").textContent="Verifying with provider…";
 const out=await relay({action:"models",provider:id,key});
 if(epoch!==connectionEpoch||!modal.open||$("providerId")?.value!==id)return;
 if(discover){providerSetup(id,key,out.models);$("providerModel").value=name;$("error").textContent=out.models.length?"Key verified · choose a model from suggestions.":"Key accepted; enter the model ID from the provider dashboard.";return;}
 if(out.models.length&&!out.models.includes(name))throw Error("Model not found in provider catalog. Discover models and select an available ID.");
 const k=id+"/"+name;cloudKeys.set(k,key);store.models[k]=store.models[k]||model();store.models[k].enabled=true;
 persist();await refresh();providerPanel();toast("API key verified; model enabled");
}
async function oauthStart(){
 const verifier=url64(bytes(32)),challenge=url64(await crypto.subtle.digest("SHA-256",te.encode(verifier)));
 pendingOAuth={verifier,expires:Date.now()+600000,epoch:connectionEpoch};
 const u=new URL("https://openrouter.ai/auth");u.searchParams.set("code_challenge",challenge);u.searchParams.set("code_challenge_method","S256");u.searchParams.set("key_label","Universal AI Council");
 popup("Sign in with OpenRouter",'<p>Open the official authorization page, sign in and authorize. Copy the one-time code shown there, then paste it here within 10 minutes.</p><p><a href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer">Open OpenRouter authorization</a></p><input id=oauthCode autocomplete=off placeholder="One-time authorization code"><p>'+btn("oauthfinish","check","Authorize connection","primary")+'</p>'+btn("provider:openrouter","arrow-left","Use API key instead"));
}
async function oauthFinish(){
 const pending=pendingOAuth,code=$("oauthCode").value.trim();
 if(!pending||pending.epoch!==connectionEpoch||Date.now()>pending.expires||!code)throw Error("Start authorization again and enter the new code.");
 pendingOAuth=null;$("oauthCode").value="";$("error").textContent="Exchanging authorization code…";
 const result=await relay({action:"oauth",provider:"openrouter",code,verifier:pending.verifier});
 if(pending.epoch!==connectionEpoch||!$("modal").open||!$("oauthCode"))return;
 const out=await relay({action:"models",provider:"openrouter",key:result.key});
 if(pending.epoch!==connectionEpoch||!$("modal").open||!$("oauthCode"))return;
 providerSetup("openrouter",result.key,out.models);$("error").textContent="OpenRouter authorized. Select a model; choose a :free model if available.";
}
async function cloudInfer(k,prompt,limit,x){
 const key=cloudKeys.get(k),i=k.indexOf("/"),provider=k.slice(0,i),name=k.slice(i+1);
 if(!cloudKeys.has(k))throw Error("Reconnect "+label(k)+" before running");
 if(x.mode==="Private")throw Error("Private mode cannot send cloud requests");
 if(x.status!=="running")throw Error("Paused");
 x.busy[k]="Cloud request";
 if(Object.hasOwn(customDefinitions(),provider)){
  const c=customDefinitions()[provider];if(c.modelId!==name)throw Error("Reconnect the custom model.");
  return customRequest({base:c.base,key,action:"chat",model:name,prompt,maxTokens:limit});
 }
 if(!catalog[provider])throw Error("Unknown provider.");
 return relay({action:"chat",provider,key,model:name,prompt,maxTokens:limit});
}
async function providerAction(a,v){
 if(a==="connect"||a==="mcp"){providerPanel();return true;}
 if(a==="account"){accountPanel();return true;}
 if(a==="settings"){popup("Workspace settings","<p>Local workspace, optional cloud providers. Keys are session-only. Private mode stays on device.</p>"+btn("account","user","Sign in / account")+btn("connect","plug","Connected AIs")+btn("audit","history","Activity log")+btn("delete","trash","Delete current project"));return true;}
 if(["profilelogin","profilecreate","profileout"].includes(a)){await accountAction(a);return true;}
 if(a==="customnew"||a==="customedit"){customSetup(v);return true;}
 if(a==="customdiscover"||a==="customsave"){await customConnect(a==="customdiscover");return true;}
 if(a==="customremove"){await customRemove(v);return true;}
 if(a==="provider"){providerSetup(v);return true;}
 if(a==="discovercloud"||a==="addcloud"){await connectCloud(v,a==="discovercloud");return true;}
 if(a==="oauthstart"){await oauthStart();return true;}
 if(a==="oauthfinish"){await oauthFinish();return true;}
 return false;
}
