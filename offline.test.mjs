import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('./sw.js',import.meta.url),'utf8');
function harness(){
 const handlers={};let deleted=[],assets=[],responses=new Map();
 const cache={addAll:async list=>{assets=list;},match:async(request)=>responses.get(typeof request==='string'?request:request.url)?.clone()};
 const context={URL,Response,Promise,Number,Math,String,caches:{open:async()=>cache,keys:async()=>['unrelated-app','brottskoder-old','brottskoder-v14.1-r5'],delete:async name=>deleted.push(name)},
 fetch:async()=>{throw new Error('offline');},self:{location:{origin:'https://example.test'},registration:{scope:'https://example.test/brottskoder/'},clients:{claim:async()=>{}},skipWaiting(){},addEventListener:(name,fn)=>handlers[name]=fn}};
 vm.runInNewContext(source,context);
 return {handlers,responses,get assets(){return assets;},deleted};
}
test('All essential offline assets exist, including PDF and icons',async()=>{
 const h=harness();let install;h.handlers.install({waitUntil:p=>install=p});await install;
 for(const path of h.assets)assert.ok((await stat(new URL('./'+(path==='./'?'index.html':path.slice(2)),import.meta.url))).isFile());
 assert.ok(h.assets.includes('./codes.json'));assert.ok(h.assets.some(path=>path.endsWith('.pdf')));
});
test('Activation only removes this app’s old cache',async()=>{
 const h=harness();let activation;h.handlers.activate({waitUntil:p=>activation=p});await activation;
 assert.deepEqual(h.deleted,['brottskoder-old']);
});
test('Offline JSON requests return JSON; missing assets never become HTML',async()=>{
 const h=harness();h.responses.set('https://example.test/brottskoder/codes.json',new Response('{"test":true}',{headers:{'Content-Type':'application/json'}}));
 let pending;h.handlers.fetch({request:new Request('https://example.test/brottskoder/codes.json'),respondWith:p=>pending=p});
 assert.deepEqual(await (await pending).json(),{test:true});
 h.handlers.fetch({request:new Request('https://example.test/brottskoder/missing.js'),respondWith:p=>pending=p});assert.equal((await pending).status,503);
});
test('Cached PDFs support byte-range requests while offline',async()=>{
 const h=harness(),url='https://example.test/brottskoder/sources/report.pdf';
 h.responses.set(url,new Response('0123456789',{headers:{'Content-Type':'application/pdf'}}));
 let pending;h.handlers.fetch({request:new Request(url,{headers:{Range:'bytes=2-5'}}),respondWith:p=>pending=p});
 const response=await pending;assert.equal(response.status,206);assert.equal(response.headers.get('Content-Range'),'bytes 2-5/10');assert.equal(await response.text(),'2345');
 h.handlers.fetch({request:new Request(url,{headers:{Range:'bytes=99-100'}}),respondWith:p=>pending=p});assert.equal((await pending).status,416);
});
test('Other origins and other GitHub project paths are not intercepted',()=>{
 const h=harness();for(const url of ['https://bra.se/','https://example.test/another-app/'])h.handlers.fetch({request:new Request(url),respondWith:()=>assert.fail('Must not intercept')});
});
