'use strict';
const assert=require('node:assert/strict');const test=require('node:test');const Module=require('node:module');
const records=new Map([
 ['historie',[{cislo:'260001',datumVystaveni:'2026-01-01'},{cislo:'260002',datumVystaveni:'2026-01-02'}]],
 ['faktura/260002',{cislo:'260002',datumVystaveni:'2026-01-02',deleted:true}],
 ['faktura/260003',{cislo:'260003',datumVystaveni:'2026-12-31',opravy:[{kdy:'2026-12-31'}]}],
 ['faktura/270001',{cislo:'270001',datumVystaveni:'2027-01-01'}],
 ['citac',{next:260004,assignments:[]}],
 ['google-drive-exporty',{one:{invoiceNumber:'260003',fileId:'fake'},two:{invoiceNumber:'270001'},test:{invoiceNumber:'260004',test:true}}]
]);
const mock={get:async k=>records.get(k)??null,list:async({prefix})=>({blobs:[...records.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))}),setJSON:async()=>{throw Error('Archive must not write');}};
const original=Module._load;Module._load=function(x,...args){if(x==='@netlify/blobs')return {getStore:()=>mock,connectLambda:()=>{}};return original.call(this,x,...args);};
const history=require('../netlify/functions/faktura-historie.js');Module._load=original;process.env.FAKTURA_TOKEN='test-only';
test('authenticated annual archive preserves original rows, corrections, tombstones and export map without writes',async()=>{
 const result=await history.handler({httpMethod:'GET',headers:{'x-faktura-token':'test-only'},queryStringParameters:{rok:'2026',zaloha:'1'}});
 assert.equal(result.statusCode,200);const json=JSON.parse(result.body);
 assert.deepEqual(json.faktury.map(v=>v.cislo),['260003','260001']);assert.equal(json.zdrojoveZaznamy.length,2);assert.equal(json.staraHistorie.length,2);assert.equal(json.citac.next,260004);assert.deepEqual(Object.keys(json.exporty),['one']);assert.equal(json.zdrojoveZaznamy[0].data.deleted,true);assert.equal(json.zdrojoveZaznamy[1].data.opravy.length,1);
});
test('archive requires original app authorization',async()=>{const result=await history.handler({httpMethod:'GET',headers:{},queryStringParameters:{rok:'2026',zaloha:'1'}});assert.equal(result.statusCode,401);});
