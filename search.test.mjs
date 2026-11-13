import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {normalize,prepare,search} from './search.js';
const data=JSON.parse(await readFile(new URL('./codes.json',import.meta.url),'utf8'));
const records=prepare(data.records);
test('All 953 records have unique four-digit codes and valid source pages',()=>{
 assert.equal(records.length,953);assert.equal(new Set(records.map(r=>r.code)).size,953);
 for(const row of records){assert.match(row.code,/^\d{4}$/);assert.ok(row.description.length>4);assert.ok(row.indexPdfPage>=105&&row.indexPdfPage<=130);assert.equal(row.indexPdfPage-row.indexPage,2);assert.ok(row.tablePdfPage>=11&&row.tablePdfPage<=104);assert.equal(row.tablePdfPage-row.tablePage,2);assert.ok(row.category);assert.ok(!row.description.includes('\ufffd'));}
});
test('Every exact code returns its corresponding description first',()=>{
 for(const row of records)assert.equal(search(records,row.code)[0]?.description,row.description);
});
test('Swedish text, accents, case and mixed query terms',()=>{
 assert.equal(normalize('  STÖLD ÅÄÖ  '),'stold aao');
 assert.deepEqual(search(records,'stold').map(r=>r.code),search(records,'STÖLD').map(r=>r.code));
 assert.equal(search(records,'misshandel 9301')[0].code,'9301');
 assert.ok(search(records,'misshandel flicka obekanta utomhus').some(r=>r.code==='9301'));
 assert.ok(search(records,'narkotika').length>0);assert.ok(search(records,'rattfylleri').length>0);
 assert.deepEqual(search(records,'narkotikabrott').map(r=>r.code),['5004','5005','5010','5011']);
 assert.equal(search(records,'narkotikabrott innehav')[0].code,'5010');
 assert.equal(search(records,'drograttfylleri')[0].code,'3070');
});
test('Partial codes, no matches, filtering and saved records',()=>{
 assert.ok(search(records,'93').every(r=>r.code.includes('93')));
 assert.equal(search(records,'finnsintexyz').length,0);
 assert.equal(search(records,'')[0].code,'0309');
 assert.ok(search(records,'',{category:'Sexualbrott'}).every(r=>r.category==='Sexualbrott'));
 const saved=new Set(['0309','9301']);assert.equal(search(records,'',{favorites:saved}).length,2);
 assert.equal(search(records,'narkotika',{favorites:saved}).length,0);
 assert.equal(search(records,'',{favorites:new Set()}).length,0);
});
test('Source discrepancy is disclosed; fraud and exploitation stay distinct',()=>{
 const exploitation=search(records,'0494')[0];const fraud=search(records,'0994')[0];
 assert.match(exploitation.description,/Människoexploatering/);assert.equal(exploitation.tablePage,16);assert.ok(exploitation.sourceNote);
 assert.match(fraud.description,/Övrigt bedrägeri/);assert.equal(fraud.tablePage,55);
 assert.equal(records.filter(r=>r.sourceNote).length,1);
});
test('Version 14.1 additions and removed code',()=>{
 for(const code of ['2005','5131','5132','5133',...Array.from({length:10},(_,i)=>String(9552+i))])assert.equal(search(records,code)[0]?.code,code);
 assert.equal(search(records,'0916').length,0);
});
test('Non-crime events are identified separately',()=>{
 for(const code of ['6001','6002','6004','7001','9003','9011','9012','9013','9992'])assert.equal(search(records,code)[0].kind,'event');
 assert.equal(records.filter(r=>r.kind==='event').length,9);
});
test('Bundled PDF matches data provenance',async()=>{
 const pdf=await readFile(new URL('./bra-2026-18-v14.1.pdf',import.meta.url));
 assert.equal(createHash('sha256').update(pdf).digest('hex'),data.meta.sha256);
});
