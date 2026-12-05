CREATE TYPE "AdminProfileStatus" AS ENUM ('ACTIVE', 'DEACTIVATED');

CREATE TABLE "AdminProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "fullName" VARCHAR(120) NOT NULL,
    "profilePhotoUrl" VARCHAR(2048),
    "displayName" VARCHAR(80),
    "jobTitle" VARCHAR(120),
    "department" VARCHAR(120),
    "status" "AdminProfileStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AdminProfile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdminProfile_userId_key" ON "AdminProfile"("userId");
CREATE INDEX "AdminProfile_status_idx" ON "AdminProfile"("status");

ALTER TABLE "AdminProfile"
ADD CONSTRAINT "AdminProfile_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
