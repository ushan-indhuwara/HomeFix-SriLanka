import { z } from "zod";

const sriLankanPhone = /^(?:\+94|0)7\d{8}$/;
const sriLankanNic = /^(?:\d{9}[VvXx]|\d{12})$/;
const enumValue = <T extends readonly [string, ...string[]]>(values: T) =>
  z.enum(values);

export const availabilityStatuses = ["AVAILABLE", "BUSY", "UNAVAILABLE"] as const;
export const verificationStatuses = ["PENDING", "VERIFIED", "REJECTED"] as const;
export const profileStatuses = ["ACTIVE", "INACTIVE", "DEACTIVATED"] as const;
export const genders = ["FEMALE", "MALE", "NON_BINARY", "PREFER_NOT_TO_SAY"] as const;
export const rateUnits = ["HOURLY", "PER_SERVICE"] as const;
export const districts = [
  "Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle",
  "Gampaha", "Hambantota", "Jaffna", "Kalutara", "Kandy", "Kegalle",
  "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara", "Monaragala",
  "Mullaitivu", "Nuwara Eliya", "Polonnaruwa", "Puttalam", "Ratnapura",
  "Trincomalee", "Vavuniya",
] as const;

const profileFields = {
  fullName: z.string().trim().min(2).max(120),
  profilePhotoUrl: z.string().url().max(2048).nullable().optional(),
  phoneNumber: z.string().trim().regex(sriLankanPhone, "Enter a valid Sri Lankan mobile number"),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  nic: z.string().trim().regex(sriLankanNic, "Enter a valid Sri Lankan NIC"),
  dateOfBirth: z.iso.date().refine((value) => new Date(value) < new Date(), "Date of birth must be in the past"),
  gender: enumValue(genders),
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(100).regex(/^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u),
  district: z.enum(districts),
  serviceCategoryIds: z.array(z.number().int().positive()).min(1).max(10),
  primaryServiceCategoryId: z.number().int().positive(),
  skills: z.array(z.string().trim().min(1).max(80)).max(30),
  yearsOfExperience: z.number().int().min(0).max(80),
  professionalDescription: z.string().trim().min(20).max(2000),
  rateAmount: z.number().positive().max(99999999.99),
  rateUnit: enumValue(rateUnits),
  availabilityStatus: enumValue(availabilityStatuses),
};

const categoryRefinement = <T extends { serviceCategoryIds: number[]; primaryServiceCategoryId: number }>(
  schema: z.ZodType<T>,
) =>
  schema.refine(
    (value) => value.serviceCategoryIds.includes(value.primaryServiceCategoryId),
    { path: ["primaryServiceCategoryId"], message: "Primary category must be included in serviceCategoryIds" },
  ).refine((value) => new Set(value.serviceCategoryIds).size === value.serviceCategoryIds.length, {
    path: ["serviceCategoryIds"],
    message: "Service categories must not contain duplicates",
  });

export const createWorkerProfileSchema = categoryRefinement(
  z.object(profileFields).strict(),
);

export const updateWorkerProfileSchema = z.object(profileFields).partial().strict()
  .refine((value) => Object.keys(value).length > 0, "At least one field must be provided")
  .refine(
    (value) => {
      const categories = value.serviceCategoryIds;
      const primary = value.primaryServiceCategoryId;
      if (categories === undefined) return primary === undefined;
      if (primary === undefined) return false;
      return categories.includes(primary) && new Set(categories).size === categories.length;
    },
    {
      path: ["serviceCategoryIds"],
      message: "When changing categories, provide distinct serviceCategoryIds and a primary category included in that list",
    },
  );

export const adminUpdateWorkerProfileSchema = z.object({
  profileStatus: enumValue(profileStatuses).optional(),
  verificationStatus: enumValue(verificationStatuses).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "At least one field must be provided");

export const workerIdSchema = z.coerce.number().int().positive();
