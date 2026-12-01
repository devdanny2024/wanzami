import test from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { approvalSchema, approveCreatorFilm, assertCreatorFilmPublishable } from "./creatorFilmReview.js";

test("creator approval and publication pipeline against isolated database", { skip: !process.env.CREATOR_REVIEW_TEST_DATABASE }, async () => {
  if (!process.env.DATABASE_URL?.includes("creator_review_test")) throw new Error("Use the isolated creator_review_test database");
  const db = new PrismaClient();
  const creator = await db.creatorAccount.create({ data: { name: "Review integration fixture", email: `review-${Date.now()}@example.test`, password: "not-a-real-account", onboardedAt: new Date() } });
  const input = approvalSchema.parse({ languages: ["tiv"], genres: ["drama"], collections: ["new-voices"], rightsVerified: true });
  const create = (patch: any = {}) => db.creatorSubmission.create({ data: { creatorId: creator.id, title: "Isolated fixture film", synopsis: "Test synopsis", posterUrl: "https://example.test/art.jpg", language: "Tiv", genres: ["Drama"], fileKey: "isolated/test/master.mp4", masterUploadedAt: new Date(), rightsDeclared: true, rightsDeclaredName: "Fixture", rightsDeclaredAt: new Date(), status: "SUBMITTED", documents: { create: { kind: "assignment_agreement", fileName: "proof.pdf", fileKey: "isolated/test/proof", encrypted: true } }, ...patch } });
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
    await create({ status: "APPROVED", linkedTitleId: legacyTitle.id, masterUploadedAt: null, fileKey: null });
    await assert.rejects(assertCreatorFilmPublishable(db, legacyTitle.id), /Film KYC/);
    await assertCreatorFilmPublishable(db, legacyTitle.id, undefined, true);
    await db.title.update({ where: { id: legacyTitle.id }, data: { archived: true } });
    await assert.rejects(assertCreatorFilmPublishable(db, legacyTitle.id, undefined, true), /Film KYC/);
    await db.title.delete({ where: { id: legacyTitle.id } });
    await db.title.delete({ where: { id: title.id } });
  } finally { await db.creatorAccount.delete({ where: { id: creator.id } }); await db.$disconnect(); }
});
