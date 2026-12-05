import { z } from "zod";

const optionalText = (maximum: number) =>
  z.string().trim().min(1).max(maximum).nullable().optional();

const profilePhotoUrl = z
  .url({ protocol: /^https?$/ })
  .max(2048)
  .nullable()
  .optional();

export const adminProfileIdSchema = z.uuid();

export const createAdminProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    profilePhotoUrl,
    displayName: optionalText(80),
    jobTitle: optionalText(120),
    department: optionalText(120),
  })
  .strict();

export const updateAdminProfileSchema = createAdminProfileSchema
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one profile field must be provided",
  });
