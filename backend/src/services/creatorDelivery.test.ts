import test from 'node:test';import assert from 'node:assert/strict';
import {assistanceSchema,missingDeliveryRequirements} from './creatorDelivery.js';
import {approveCreatorFilm} from './creatorFilmReview.js';
const ready={title:'A real film',synopsis:'A film synopsis',fileKey:'creator-submissions/1/master',masterUploadedAt:new Date(),trailerKey:'creator-trailers/1/trailer',trailerUploadedAt:new Date(),posterUrl:'https://example.test/poster.jpg',thumbnailUrl:'https://example.test/still.jpg',language:'english',genres:['drama'],cast:['Actor'],crew:['Director'],runtimeMinutes:90,releaseDate:new Date('2026-01-01'),maturityRating:'PG',rightsDeclared:true,rightsDeclaredName:'Filmmaker',documents:[{kind:'licence_agreement'}]};
test('full viewer package requires trailer, still, credits, runtime, release date and rating',()=>{
 assert.deepEqual(missingDeliveryRequirements(ready),[]);
 for(const key of ['trailerKey','trailerUploadedAt','thumbnailUrl','runtimeMinutes','releaseDate','maturityRating']as const)assert.ok(missingDeliveryRequirements({...ready,[key]:null}).length,key);
 assert.ok(missingDeliveryRequirements({...ready,cast:[]}).length);assert.ok(missingDeliveryRequirements({...ready,crew:[]}).length);assert.ok(missingDeliveryRequirements({...ready,documents:[{kind:'id'}]}).length);
});
test('help requires at least one HTTPS sharing link and valid contact details',()=>{
 const valid={contactMethod:'EMAIL',contact:'',links:{master:'https://drive.google.com/file/example'}};assert.ok(assistanceSchema.safeParse(valid).success);
 for(const patch of [{links:{}},{links:{master:'javascript:alert(1)'}},{links:{master:'https://user:password@example.test/file'}},{contact:'bad-email'},{contactMethod:'WHATSAPP',contact:''},{links:{master:'http://example.test/file'}}])assert.ok(!assistanceSchema.safeParse({...valid,...patch}).success);
 assert.ok(assistanceSchema.safeParse({...valid,contactMethod:'WHATSAPP',contact:'+234 800 123 4567'}).success);
});
test('approval transfers film page metadata, still and private trailer reference into a hidden title',async()=>{
 let data:any;const submission={...ready,id:12n,creatorId:1n,requirementsVersion:2,status:'SUBMITTED',linkedTitleId:null,creator:{status:'ACTIVE',onboardedAt:new Date()},suggestedPpvPriceNaira:2500};
 const tx:any={$queryRaw:async()=>[],creatorSubmission:{findUnique:async()=>submission,update:async({data:d}:any)=>({...submission,...d})},title:{create:async({data:d}:any)=>{data=d;return{id:99n};}},assetVersion:{createMany:async()=>({count:3})},uploadJob:{create:async()=>({id:123n})}};
 const result=await approveCreatorFilm(tx,12n,1n,{languages:['english'],genres:['drama'],collections:['select'],rightsVerified:true},1024);
 assert.equal(data.thumbnailUrl,ready.thumbnailUrl);assert.ok(data.trailerUrl.endsWith('/'+ready.trailerKey));assert.ok(data.archived&&data.pendingReview);assert.equal(data.isPpv,true);assert.equal(data.ppvPriceNaira,2500);assert.equal(data.ppvCurrency,'NGN');assert.equal(data.runtimeMinutes,90);assert.deepEqual(data.cast,['Actor']);assert.deepEqual(data.crew,['Director']);assert.equal(result.submission.linkedTitleId,99n);
 submission.thumbnailUrl=null as any;await assert.rejects(approveCreatorFilm(tx,12n,1n,{languages:['english'],genres:['drama'],collections:['select'],rightsVerified:true},1024),/landscape/);
});
