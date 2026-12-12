
import test from "node:test";
import assert from "node:assert/strict";
import {normalizeCustomBase,normalizeCustomApp,validCustomModel,customRequest} from "./custom-provider.mjs";
test("rejects unsafe or malformed endpoints",()=>{
 for(const u of ["http://api.example.com/v1","https://user:pass@api.example.com/v1","https://api.example.com/v1?key=x","https://api.example.com/v1#x","https://127.0.0.1/v1","https://api.example.com/v1/chat/completions"])assert.throws(()=>normalizeCustomBase(u));
 assert.equal(normalizeCustomBase("https://api.example.com/v1/"),"https://api.example.com/v1");
 assert.throws(()=>normalizeCustomApp("javascript:alert(1)"));
 assert.equal(validCustomModel("vendor/model:free"),true);
});
test("direct model discovery and no cookies or redirects",async()=>{
 const response=await customRequest({base:"https://api.example.com/v1",key:"example-key",action:"models"},async(url,opts)=>{
 assert.equal(url,"https://api.example.com/v1/models");assert.equal(opts.credentials,"omit");assert.equal(opts.redirect,"error");assert.equal(opts.mode,"cors");assert.equal(opts.headers.Authorization,"Bearer example-key");
 return new Response(JSON.stringify({data:[{id:"vendor/model"},{id:"vendor/model"},{id:"bad model"}]}));
 });assert.deepEqual(response.models,["vendor/model"]);
});
test("chat test uses configured model and returns real response shape",async()=>{
 const result=await customRequest({base:"https://api.example.com/v1",key:"",action:"chat",model:"vendor/model",prompt:"hello",maxTokens:32},async(url,opts)=>{
 assert.equal(url,"https://api.example.com/v1/chat/completions");assert.equal(opts.headers.Authorization,undefined);assert.equal(JSON.parse(opts.body).model,"vendor/model");
 return new Response(JSON.stringify({choices:[{message:{content:"Hello"}}],usage:{completion_tokens:2}}));
 });assert.deepEqual(result,{text:"Hello",tokens:2});
});
test("failed or incompatible connections are rejected",async()=>{
 const input={base:"https://api.example.com/v1",key:"secret-key",action:"chat",model:"test",prompt:"hello",maxTokens:32};
 await assert.rejects(customRequest(input,async()=>new Response("secret-key",{status:401})),e=>e.message.includes("401")&&!e.message.includes("secret-key"));
 await assert.rejects(customRequest(input,async()=>new Response(JSON.stringify({choices:[]}))),/No compatible/);
 await assert.rejects(customRequest(input,async()=>{throw Error("cors")}),/CORS/);
});
