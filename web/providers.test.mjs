
import test from "node:test";
import assert from "node:assert/strict";
import { GET, POST } from "../api/council.mjs";
const handler=req=>req.method==="GET"?GET(req):POST(req);
const req=(body,origin="https://council.test")=>new Request("https://council.test/api/council",{method:"POST",headers:{"Content-Type":"application/json",origin},body:JSON.stringify(body)});
test("health and validation",async()=>{
 assert.equal((await handler(new Request("https://council.test/api/council"))).status,200);
 assert.equal((await handler(req({provider:"constructor"}))).status,400);
 assert.equal((await handler(req({provider:"openai"},"https://evil.test"))).status,403);
 assert.equal((await handler(req({provider:"openai",action:"chat",key:"test-key-123",model:"bad model",prompt:"hello",maxTokens:100}))).status,400);
});
test("mock credential discovery and chat adapters",async()=>{
 const old=globalThis.fetch,seen=[];
 globalThis.fetch=async(url,opts)=>{seen.push([url,opts]);return new Response(JSON.stringify(url.endsWith("/models")?{data:[{id:"example-model"}]}:url.endsWith("/messages")?{content:[{type:"text",text:"Claude response"}],usage:{output_tokens:3}}:{choices:[{message:{content:"AI response"}}],usage:{completion_tokens:4}}),{status:200});};
 try{
  const a=await handler(req({provider:"gemini",action:"models",key:"test-key-123"}));assert.deepEqual((await a.json()).models,["example-model"]);
  const payload={action:"chat",key:"test-key-123",model:"example-model",prompt:"hello",maxTokens:100};
  assert.equal((await (await handler(req({...payload,provider:"openai"}))).json()).text,"AI response");
  assert.equal((await (await handler(req({...payload,provider:"anthropic"}))).json()).text,"Claude response");
  assert.equal(seen[1][0],"https://api.openai.com/v1/chat/completions");assert.equal(JSON.parse(seen[1][1].body).max_completion_tokens,100);
  assert.equal(seen[2][1].headers["x-api-key"],"test-key-123");assert.equal(seen[2][1].redirect,"error");
 }finally{globalThis.fetch=old;}
});
test("upstream errors do not leak credentials",async()=>{
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response("secret test-key-123",{status:401});
 try{const r=await handler(req({action:"models",provider:"openai",key:"test-key-123"}));assert.equal(r.status,401);assert.ok(!(await r.text()).includes("test-key-123"));}finally{globalThis.fetch=old;}
});
