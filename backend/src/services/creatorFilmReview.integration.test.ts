import test from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { approvalSchema, approveCreatorFilm, assertCreatorFilmPublishable } from "./creatorFilmReview.js";

test("creator approval and publication pipeline against isolated database", { skip: !process.env.CREATOR_REVIEW_TEST_DATABASE }, async () => {
  if (!process.env.DATABASE_URL?.includes("creator_review_test")) throw new Error("Use the isolated creator_review_test database");
  const db = new PrismaClient();
  const creator = await db.creatorAccount.create({ data: { name: "Review integration fixture", email: `review-${Date.now()}@example.test`, password: "not-a-real-account", onboardedAt: new Date() } });
  const input = approvalSchema.parse({ languages: ["tiv"], genres: ["drama"], collections: ["new-voices"], rightsVerified: true });
  const create = (patch: any = {}) => db.creatorSubmission.create({ data: { creatorId: creator.id, title: "Isolated fixture film", requirementsVersion: 2, thumbnailUrl: "https://example.test/still.jpg", trailerKey: "isolated/test/trailer.mp4", trailerUploadedAt: new Date(), runtimeMinutes: 90, releaseDate: new Date("2026-01-01"), maturityRating: "PG", cast: ["Actor"], crew: ["Director"], synopsis: "Test synopsis", posterUrl: "https://example.test/art.jpg", language: "Tiv", genres: ["Drama"], fileKey: "isolated/test/master.mp4", masterUploadedAt: new Date(), rightsDeclared: true, rightsDeclaredName: "Fixture", rightsDeclaredAt: new Date(), status: "SUBMITTED", documents: { create: { kind: "assignment_agreement", fileName: "proof.pdf", fileKey: "isolated/test/proof", encrypted: true } }, ...patch } });
  try {
    const incomplete = await create({ masterUploadedAt: null });
    await assert.rejects(db.$transaction(tx => approveCreatorFilm(tx, incomplete.id, 1n, input, 1024)), /Completed film/);
    const idOnly = await create({ documents: { create: { kind: "id", fileName: "id.pdf", fileKey: "fixture/id" } } });
    await assert.rejects(db.$transaction(tx => approveCreatorFilm(tx, idOnly.id, 1n, input, 1024)), /Film KYC/);
    const draft = await create({ status: "DRAFT" });
    await assert.rejects(db.$transaction(tx => approveCreatorFilm(tx, draft.id, 1n, input, 1024)), /cannot be approved/);
    const s = await create();
    const concurrent = await Promise.allSettled([db.$transaction(tx => approveCreatorFilm(tx, s.id, 1n, input, 1024)),db.$transaction(tx => approveCreatorFilm(tx, s.id, 1n, input, 1024))]);
    assert.equal(concurrent.filter(x => x.status === "fulfilled").length, 1);
    const approved = await db.creatorSubmission.findUniqueOrThrow({ where: { id: s.id } });
    assert.equal(approved.status, "APPROVED");
    assert.deepEqual(approved.languages, ["tiv", "indigenous"]);
    assert.ok(approved.filmKycReviewedAt && approved.categoryReviewedAt);
    const title = await db.title.findUniqueOrThrow({ where: { id: approved.linkedTitleId! } });
    assert.equal(title.thumbnailUrl, "https://example.test/still.jpg"); assert.ok(title.trailerUrl?.endsWith("/isolated/test/trailer.mp4"));
    assert.equal(title.archived, true); assert.equal(title.pendingReview, true);
    assert.equal(await db.uploadJob.count({ where: { titleId: title.id } }), 1);
    await assert.rejects(assertCreatorFilmPublishable(db, title.id), /processing must complete/);
    await db.assetVersion.updateMany({ where: { titleId: title.id }, data: { status: "READY", url: "s3://fixture/master.m3u8" } });
    await db.uploadJob.updateMany({ where: { titleId: title.id }, data: { status: "COMPLETED" } });
    await assertCreatorFilmPublishable(db, title.id);
    await assert.rejects(assertCreatorFilmPublishable(db, title.id, { genres: [] }), /valid language/);
    await db.creatorAccount.update({ where: { id: creator.id }, data: { status: "SUSPENDED" } });
    await assert.rejects(assertCreatorFilmPublishable(db, title.id), /Film KYC/);
    await db.creatorAccount.update({ where: { id: creator.id }, data: { status: "ACTIVE" } });
    await db.creatorSubmission.update({ where: { id: s.id }, data: { filmKycReviewedAt: null } });
    await assert.rejects(assertCreatorFilmPublishable(db, title.id), /Film KYC/);
    const legacyTitle = await db.title.create({ data: { name: "Existing live fixture", type: "MOVIE", archived: false, pendingReview: false } });
    await create({ status: "APPROVED", requirementsVersion: 1, linkedTitleId: legacyTitle.id, masterUploadedAt: null, fileKey: null });
    await assert.rejects(assertCreatorFilmPublishable(db, legacyTitle.id), /Film KYC/);
    await assertCreatorFilmPublishable(db, legacyTitle.id, undefined, true);
    await db.title.update({ where: { id: legacyTitle.id }, data: { archived: true } });
    await assert.rejects(assertCreatorFilmPublishable(db, legacyTitle.id, undefined, true), /Film KYC/);
    await db.title.delete({ where: { id: legacyTitle.id } });
    await db.title.delete({ where: { id: title.id } });
  } finally { await db.creatorAccount.delete({ where: { id: creator.id } }); await db.$disconnect(); }
});

test("upload-help intake remains private and staff preparation cannot forge creator KYC", {skip: !process.env.CREATOR_REVIEW_TEST_DATABASE}, async()=>{
 if(!process.env.DATABASE_URL?.includes('creator_review_test'))throw Error('Use isolated creator_review_test database');
 const {default:express}=await import('express');const {default:routes}=await import('../routes/creatorRoutes.js');const {signCreatorAccessToken}=await import('../auth/creatorJwt.js');const {signAccessToken}=await import('../auth/jwt.js');const {prisma}=await import('../prisma.js');
 const db=new PrismaClient(),stamp=Date.now();const creator=await db.creatorAccount.create({data:{email:`assistance-${stamp}@example.test`,name:'Assistance fixture',password:'fixture-only',onboardedAt:new Date()}}),other=await db.creatorAccount.create({data:{email:`other-${stamp}@example.test`,name:'Other fixture',password:'fixture-only',onboardedAt:new Date()}});
 const film=await db.creatorSubmission.create({data:{creatorId:creator.id,title:'Assisted fixture',deliveryMethod:'ASSISTED'}});const app=express();app.use(express.json(),routes);const server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));const base='http://127.0.0.1:'+(server.address()as any).port;
 const owner=signCreatorAccessToken({creatorId:creator.id,email:creator.email}),stranger=signCreatorAccessToken({creatorId:other.id,email:other.email}),admin=signAccessToken({userId:1n,email:'admin@example.test',role:'SUPER_ADMIN',permissions:[],deviceId:'fixture'}),unprivileged=signAccessToken({userId:2n,email:'analytics@example.test',role:'ANALYTICS',permissions:[],deviceId:'fixture'});
 const request=(path:string,token:string,method='GET',body?:any)=>fetch(base+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 try{
  for(const [suffix,method]of [['/prepare','PATCH'],['/master/start','POST'],['/trailer/complete','POST'],['/still','POST'],['/prepare/submit','POST']]){const url=base+`/admin/creators/submissions/${film.id}`+suffix;assert.equal((await fetch(url,{method})).status,401);assert.equal((await request(`/admin/creators/submissions/${film.id}`+suffix,unprivileged,method)).status,403);}
  const path=`/creators/submissions/${film.id}`,intake={contactMethod:'WHATSAPP',contact:'+234 800 123 4567',note:'Please help with uploads',links:{master:'https://drive.google.com/file/fixture'}};
  assert.equal((await request(path,stranger)).status,404);
  assert.equal((await request(path+'/assistance',owner,'POST',intake)).status,200);
  assert.equal((await request(path+'/assistance',owner,'POST',intake)).status,200);
  let row=await db.creatorSubmission.findUniqueOrThrow({where:{id:film.id}});assert.equal(row.status,'DRAFT');assert.equal(row.assistanceStatus,'REQUESTED');assert.ok(row.assistanceRequestedAt);assert.equal(row.masterUploadedAt,null);
  const staff=`/admin/creators/submissions/${film.id}`;
  assert.equal((await request(staff+'/prepare',unprivileged,'PATCH',{synopsis:'Updated'})).status,403);
  assert.equal((await request(staff+'/prepare',admin,'PATCH',{rightsDeclared:true,rightsDeclaredName:'Staff'})).status,400);
  assert.equal((await request(staff+'/prepare',admin,'PATCH',{synopsis:'Updated synopsis',languages:['yoruba'],language:'yoruba',genres:['drama']})).status,200);
  row=await db.creatorSubmission.findUniqueOrThrow({where:{id:film.id}});assert.equal(row.assistanceStatus,'WORKING');assert.equal(row.rightsDeclared,false);assert.equal(row.assistanceHandledBy,1n);
  const queue=await request('/admin/creators/submissions?status=ASSISTANCE',admin);assert.equal(queue.status,200);assert.ok((await queue.json()).submissions.some((s:any)=>s.id===film.id.toString()&&s.assistanceLinks.master===intake.links.master));
  assert.equal((await request(staff+'/prepare/submit',admin,'POST',{})).status,400);
  assert.equal((await request(path,owner,'PATCH',{deliveryMethod:'DIRECT'})).status,200);
  assert.equal((await request(staff+'/prepare',admin,'PATCH',{synopsis:'Not permitted'})).status,409);
 }finally{await new Promise<void>(r=>server.close(()=>r()));await db.creatorAccount.deleteMany({where:{id:{in:[creator.id,other.id]}}});await prisma.$disconnect();await db.$disconnect();const {transcodeQueue}=await import("../queues/transcodeQueue.js");await transcodeQueue.disconnect();}
});
