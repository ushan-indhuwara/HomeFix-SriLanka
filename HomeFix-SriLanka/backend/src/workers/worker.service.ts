import type { Prisma } from "@prisma/client";
import { HttpError } from "../errors.js";
import { workerRepository } from "./worker.repository.js";
import type {
  adminUpdateWorkerProfileSchema,
  createWorkerProfileSchema,
  updateWorkerProfileSchema,
} from "./worker.schemas.js";
import type { z } from "zod";

type CreateProfile = z.infer<typeof createWorkerProfileSchema>;
type UpdateProfile = z.infer<typeof updateWorkerProfileSchema>;
type AdminUpdate = z.infer<typeof adminUpdateWorkerProfileSchema>;
type IncludedProfile = NonNullable<Awaited<ReturnType<typeof workerRepository.findById>>>;

const categoryConnections = (profile: CreateProfile | UpdateProfile) =>
  profile.serviceCategoryIds === undefined
    ? undefined
    : profile.serviceCategoryIds.map((id) => ({
        id,
        primary: id === profile.primaryServiceCategoryId,
      }));

function assertCategoriesExist(ids: number[]) {
  return workerRepository.categoriesExist(ids).then((exists) => {
    if (!exists) {
      throw new HttpError(400, "One or more service categories do not exist or are inactive");
    }
  });
}

function publicProfile(profile: IncludedProfile) {
  return {
    workerId: profile.workerId,
    fullName: profile.fullName,
    profilePhotoUrl: profile.profilePhotoUrl,
    city: profile.city,
    district: profile.district,
    serviceCategory: profile.serviceCategories.find((item) => item.isPrimary)?.serviceCategory.name ?? null,
    serviceCategories: profile.serviceCategories.map((item) => item.serviceCategory.name),
    skills: profile.skills,
    yearsOfExperience: profile.yearsOfExperience,
    professionalDescription: profile.professionalDescription,
    rateAmount: Number(profile.rateAmount),
    rateUnit: profile.rateUnit,
    availabilityStatus: profile.availabilityStatus,
    verificationStatus: profile.verificationStatus,
    rating: Number(profile.rating),
    totalReviews: profile.totalReviews,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

function privateProfile(profile: IncludedProfile) {
  return {
    ...publicProfile(profile),
    userId: profile.userId,
    phoneNumber: profile.phoneNumber,
    email: profile.email,
    nic: profile.nic,
    dateOfBirth: profile.dateOfBirth.toISOString().slice(0, 10),
    gender: profile.gender,
    address: profile.address,
    profileStatus: profile.profileStatus,
    serviceCategoryIds: profile.serviceCategories.map((item) => item.serviceCategoryId),
    primaryServiceCategoryId:
      profile.serviceCategories.find((item) => item.isPrimary)?.serviceCategoryId ?? null,
  };
}

function requireProfile(profile: Awaited<ReturnType<typeof workerRepository.findById>>) {
  if (!profile) {
    throw new HttpError(404, "Worker profile not found");
  }
  return profile;
}

export const workerService = {
  async create(userId: string, input: CreateProfile) {
    const existing = await workerRepository.findByUserId(userId);
    if (existing) {
      throw new HttpError(409, "This account already has a worker profile");
    }
    await assertCategoriesExist(input.serviceCategoryIds);

    const { serviceCategoryIds: _serviceCategoryIds, primaryServiceCategoryId: _primary, ...fields } = input;
    const data: Prisma.WorkerProfileCreateInput = {
      ...fields,
      profilePhotoUrl: fields.profilePhotoUrl ?? null,
      dateOfBirth: new Date(`${fields.dateOfBirth}T00:00:00.000Z`),
      user: { connect: { id: userId } },
    };
    const profile = await workerRepository.create(data, categoryConnections(input) ?? []);
    return privateProfile(profile);
  },

  async getOwn(userId: string) {
    return privateProfile(requireProfile(await workerRepository.findByUserId(userId)));
  },

  async getPublic(workerId: number) {
    const profile = await workerRepository.findPublicById(workerId);
    if (!profile) {
      throw new HttpError(404, "Active worker profile not found");
    }
    return publicProfile(profile);
  },

  async updateOwn(userId: string, input: UpdateProfile) {
    const existing = requireProfile(await workerRepository.findByUserId(userId));
    if (existing.profileStatus === "DEACTIVATED") {
      throw new HttpError(409, "A deactivated profile cannot be updated");
    }
    if (input.serviceCategoryIds) {
      await assertCategoriesExist(input.serviceCategoryIds);
    }
    const {
      serviceCategoryIds: _categories,
      primaryServiceCategoryId: _primary,
      dateOfBirth,
      ...fields
    } = input;
    const data: Prisma.WorkerProfileUpdateInput = {
      ...(fields.fullName === undefined ? {} : { fullName: fields.fullName }),
      ...(fields.profilePhotoUrl === undefined ? {} : { profilePhotoUrl: fields.profilePhotoUrl }),
      ...(fields.phoneNumber === undefined ? {} : { phoneNumber: fields.phoneNumber }),
      ...(fields.email === undefined ? {} : { email: fields.email }),
      ...(fields.nic === undefined ? {} : { nic: fields.nic }),
      ...(fields.gender === undefined ? {} : { gender: fields.gender }),
      ...(fields.address === undefined ? {} : { address: fields.address }),
      ...(fields.city === undefined ? {} : { city: fields.city }),
      ...(fields.district === undefined ? {} : { district: fields.district }),
      ...(fields.skills === undefined ? {} : { skills: fields.skills }),
      ...(fields.yearsOfExperience === undefined ? {} : { yearsOfExperience: fields.yearsOfExperience }),
      ...(fields.professionalDescription === undefined
        ? {}
        : { professionalDescription: fields.professionalDescription }),
      ...(fields.rateAmount === undefined ? {} : { rateAmount: fields.rateAmount }),
      ...(fields.rateUnit === undefined ? {} : { rateUnit: fields.rateUnit }),
      ...(fields.availabilityStatus === undefined
        ? {}
        : { availabilityStatus: fields.availabilityStatus }),
      ...(dateOfBirth === undefined
        ? {}
        : { dateOfBirth: new Date(`${dateOfBirth}T00:00:00.000Z`) }),
    };
    const profile = await workerRepository.update(
      existing.workerId,
      data,
      categoryConnections(input),
    );
    return privateProfile(profile);
  },

  async deactivateOwn(userId: string) {
    const existing = requireProfile(await workerRepository.findByUserId(userId));
    if (existing.profileStatus === "DEACTIVATED") {
      throw new HttpError(409, "Worker profile is already deactivated");
    }
    await workerRepository.update(existing.workerId, {
      profileStatus: "DEACTIVATED",
      availabilityStatus: "UNAVAILABLE",
    });
  },

  async getForAdmin(workerId: number) {
    return privateProfile(requireProfile(await workerRepository.findById(workerId)));
  },

  async updateForAdmin(workerId: number, input: AdminUpdate) {
    const existing = requireProfile(await workerRepository.findById(workerId));
    const data: Prisma.WorkerProfileUpdateInput = {
      ...(input.profileStatus === undefined ? {} : { profileStatus: input.profileStatus }),
      ...(input.verificationStatus === undefined
        ? {}
        : { verificationStatus: input.verificationStatus }),
    };
    if (input.profileStatus === "DEACTIVATED") {
      data.availabilityStatus = "UNAVAILABLE";
    }
    return privateProfile(await workerRepository.update(existing.workerId, data));
  },
};
