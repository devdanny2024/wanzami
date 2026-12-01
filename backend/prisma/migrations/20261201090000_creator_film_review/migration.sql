ALTER TABLE "CreatorSubmission"
ADD COLUMN "masterUploadedAt" TIMESTAMP(3),
ADD COLUMN "trailerUploadedAt" TIMESTAMP(3),
ADD COLUMN "languages" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "collections" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "filmKycReviewedAt" TIMESTAMP(3),
ADD COLUMN "filmKycReviewerId" BIGINT,
ADD COLUMN "categoryReviewedAt" TIMESTAMP(3);
ALTER TABLE "CreatorDocument" ADD COLUMN "encrypted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "contentType" TEXT NOT NULL DEFAULT 'application/octet-stream';
