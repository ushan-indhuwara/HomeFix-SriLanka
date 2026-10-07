import assert from "node:assert/strict";
import test from "node:test";
import {
  createWorkerProfileSchema,
  updateWorkerProfileSchema,
} from "./worker.schemas.js";

const validProfile = {
  fullName: "Example Worker",
  phoneNumber: "+94771234567",
  email: "WORKER@example.com",
  nic: "199012345678",
  dateOfBirth: "1990-05-14",
  gender: "MALE",
  address: "12 Main Street, Peradeniya",
  city: "Kandy",
  district: "Kandy",
  serviceCategoryIds: [1, 2],
  primaryServiceCategoryId: 1,
  skills: ["Pipe fitting", "Leak repair"],
  yearsOfExperience: 5,
  professionalDescription: "Experienced plumbing professional serving homes in Kandy.",
  rateAmount: 2500,
  rateUnit: "HOURLY",
  availabilityStatus: "AVAILABLE",
} as const;

test("accepts valid worker details and normalizes email", () => {
  const parsed = createWorkerProfileSchema.parse(validProfile);
  assert.equal(parsed.email, "worker@example.com");
});

test("rejects malformed phone numbers, unknown districts, and extra fields", () => {
  assert.equal(createWorkerProfileSchema.safeParse({
    ...validProfile,
    phoneNumber: "123",
  }).success, false);
  assert.equal(createWorkerProfileSchema.safeParse({
    ...validProfile,
    district: "Not a Sri Lankan district",
  }).success, false);
  assert.equal(createWorkerProfileSchema.safeParse({
    ...validProfile,
    password: "must not be accepted",
  }).success, false);
});

test("requires complete, distinct category selections when changing categories", () => {
  assert.equal(updateWorkerProfileSchema.safeParse({ city: "Colombo" }).success, true);
  assert.equal(updateWorkerProfileSchema.safeParse({ serviceCategoryIds: [1] }).success, false);
  assert.equal(updateWorkerProfileSchema.safeParse({
    serviceCategoryIds: [1, 1],
    primaryServiceCategoryId: 1,
  }).success, false);
});
