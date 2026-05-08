-- Add AvatarTransformation table for Replicate-based style transformer history.

CREATE TABLE "AvatarTransformation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "predictionId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'starting',
    "styleId" TEXT NOT NULL,
    "sourceImageUrl" TEXT NOT NULL,
    "sourceStorageKey" TEXT,
    "outputImageUrl" TEXT,
    "outputStorageKey" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AvatarTransformation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AvatarTransformation_predictionId_key" ON "AvatarTransformation"("predictionId");
CREATE INDEX "AvatarTransformation_userId_createdAt_idx" ON "AvatarTransformation"("userId", "createdAt");
CREATE INDEX "AvatarTransformation_predictionId_idx" ON "AvatarTransformation"("predictionId");
CREATE INDEX "AvatarTransformation_status_idx" ON "AvatarTransformation"("status");

ALTER TABLE "AvatarTransformation" ADD CONSTRAINT "AvatarTransformation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
