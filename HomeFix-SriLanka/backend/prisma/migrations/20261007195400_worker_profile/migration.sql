-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CLIENT', 'WORKER', 'HOME_OWNER', 'ADMIN');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('FEMALE', 'MALE', 'NON_BINARY', 'PREFER_NOT_TO_SAY');

-- CreateEnum
CREATE TYPE "AvailabilityStatus" AS ENUM ('AVAILABLE', 'BUSY', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "WorkerProfileStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "RateUnit" AS ENUM ('HOURLY', 'PER_SERVICE');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "role" "UserRole" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkerProfile" (
    "workerId" SERIAL NOT NULL,
    "userId" UUID NOT NULL,
    "fullName" VARCHAR(120) NOT NULL,
    "profilePhotoUrl" VARCHAR(2048),
    "phoneNumber" VARCHAR(16) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "nic" VARCHAR(12) NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "gender" "Gender" NOT NULL,
    "address" VARCHAR(300) NOT NULL,
    "city" VARCHAR(100) NOT NULL,
    "district" VARCHAR(100) NOT NULL,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "yearsOfExperience" INTEGER NOT NULL,
    "professionalDescription" VARCHAR(2000) NOT NULL,
    "rateAmount" DECIMAL(10,2) NOT NULL,
    "rateUnit" "RateUnit" NOT NULL DEFAULT 'HOURLY',
    "availabilityStatus" "AvailabilityStatus" NOT NULL DEFAULT 'AVAILABLE',
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "profileStatus" "WorkerProfileStatus" NOT NULL DEFAULT 'ACTIVE',
    "rating" DECIMAL(2,1) NOT NULL DEFAULT 0,
    "totalReviews" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "WorkerProfile_pkey" PRIMARY KEY ("workerId")
);

-- CreateTable
CREATE TABLE "ServiceCategory" (
    "serviceCategoryId" SERIAL NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceCategory_pkey" PRIMARY KEY ("serviceCategoryId")
);

-- CreateTable
CREATE TABLE "WorkerServiceCategory" (
    "workerId" INTEGER NOT NULL,
    "serviceCategoryId" INTEGER NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "WorkerServiceCategory_pkey" PRIMARY KEY ("workerId","serviceCategoryId")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "WorkerProfile_userId_key" ON "WorkerProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkerProfile_phoneNumber_key" ON "WorkerProfile"("phoneNumber");

-- CreateIndex
CREATE UNIQUE INDEX "WorkerProfile_nic_key" ON "WorkerProfile"("nic");

-- CreateIndex
CREATE INDEX "WorkerProfile_city_district_availabilityStatus_idx" ON "WorkerProfile"("city", "district", "availabilityStatus");

-- CreateIndex
CREATE INDEX "WorkerProfile_verificationStatus_profileStatus_idx" ON "WorkerProfile"("verificationStatus", "profileStatus");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceCategory_name_key" ON "ServiceCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceCategory_slug_key" ON "ServiceCategory"("slug");

-- CreateIndex
CREATE INDEX "WorkerServiceCategory_serviceCategoryId_workerId_idx" ON "WorkerServiceCategory"("serviceCategoryId", "workerId");

-- AddForeignKey
ALTER TABLE "WorkerProfile" ADD CONSTRAINT "WorkerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkerServiceCategory" ADD CONSTRAINT "WorkerServiceCategory_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "WorkerProfile"("workerId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkerServiceCategory" ADD CONSTRAINT "WorkerServiceCategory_serviceCategoryId_fkey" FOREIGN KEY ("serviceCategoryId") REFERENCES "ServiceCategory"("serviceCategoryId") ON DELETE RESTRICT ON UPDATE CASCADE;
