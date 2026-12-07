import test from 'node:test';
import assert from 'node:assert/strict';
import { dispatchCreatorReleaseEmails } from './creatorReleaseMail.js';
function fixture(delivery: any) {
 const row:any={id:'creator-release-6',to:'creator@example.test',subject:'Film ready',body:'Ready',status:'PENDING',attempts:0,createdAt:new Date(),updatedAt:new Date(),nextAttemptAt:null};let sends=0;
 const submission:any={id:6n,creatorId:8n,title:'HIGHER CRIME',status:'APPROVED',releaseReadyAt:new Date(),firstPublishedAt:null,filmKycReviewedAt:new Date(),categoryReviewedAt:new Date(),creator:{status:'ACTIVE',name:'Creator',email:row.to},linkedTitle:{id:171n,archived:true,pendingReview:true,isPpv:true,ppvPriceNaira:2500,ppvCurrency:'NGN',uploadJobs:[{status:'COMPLETED'}],assetVersions:[{status:'READY',url:'private-playlist'}]}};
 const db:any={mailSuiteSend:{findMany:async()=>row.status==='PENDING'?[structuredClone(row)]:[],updateMany:async({where,data}:any)=>{if(typeof where.id==='object')return{count:0};if(row.status!==where.status)return{count:0};Object.assign(row,data,{attempts:row.attempts+1,updatedAt:new Date()});return{count:1}},update:async({data}:any)=>{Object.assign(row,data);return row}},creatorSubmission:{findUnique:async()=>submission}};
 const deliver:any=async(options:any)=>{sends++;assert.equal(options.strict,true);assert.match(options.text,/₦2,500/);return delivery};
 return{row,submission,db,deliver,sends:()=>sends};
}
test('ready emails are sent once, recorded with message id and remain separate from publication',async()=>{const f=fixture({ok:true,messageId:'message@example.test'});assert.equal((await dispatchCreatorReleaseEmails(1,f)).sent,1);await dispatchCreatorReleaseEmails(1,f);assert.equal(f.sends(),1);assert.equal(f.row.status,'SENT');assert.equal(f.row.messageId,'message@example.test');assert.ok(f.submission.linkedTitle.archived)});
test('an uncertain SMTP response is not automatically sent again',async()=>{const f=fixture({ok:false,uncertain:true,error:'SMTP handoff timeout'});await dispatchCreatorReleaseEmails(1,f);await dispatchCreatorReleaseEmails(1,f);assert.equal(f.row.status,'UNKNOWN');assert.equal(f.sends(),1);assert.equal(f.row.nextAttemptAt,null)});
test('a definite delivery failure schedules a bounded retry',async()=>{const f=fixture({ok:false,error:'SMTP unavailable'});await dispatchCreatorReleaseEmails(1,f);assert.equal(f.row.status,'FAILED');assert.equal(f.row.attempts,1);assert.ok(f.row.nextAttemptAt>new Date());assert.equal(f.row.sentAt,null)});
test('revoked approval cancels the queued email before SMTP',async()=>{const f=fixture({ok:true});f.submission.status='REJECTED';await dispatchCreatorReleaseEmails(1,f);assert.equal(f.row.status,'CANCELLED');assert.equal(f.sends(),0)});
