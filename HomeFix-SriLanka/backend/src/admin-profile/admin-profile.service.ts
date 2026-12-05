import {
  AdminProfileAlreadyExistsError,
  AdminProfileHttpError,
} from "./admin-profile.errors.js";
import type {
  AdminProfileRecord,
  AdminProfileStore,
  AdminProfileView,
  CreateAdminProfileInput,
  UpdateAdminProfileInput,
} from "./admin-profile.types.js";

function toView(profile: AdminProfileRecord): AdminProfileView {
  return {
    id: profile.id,
    userId: profile.userId,
    fullName: profile.fullName,
    profilePhotoUrl: profile.profilePhotoUrl,
    displayName: profile.displayName,
    jobTitle: profile.jobTitle,
    department: profile.department,
    status: profile.status,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
    account: {
      id: profile.user.id,
      email: profile.user.email,
      role: profile.user.role,
      createdAt: profile.user.createdAt,
    },
  };
}

function requireProfile(
  profile: AdminProfileRecord | null,
): AdminProfileRecord {
  if (!profile) {
    throw new AdminProfileHttpError(404, "Admin profile not found");
  }
  return profile;
}

export function createAdminProfileService(store: AdminProfileStore) {
  return {
    async create(
      userId: string,
      input: CreateAdminProfileInput,
    ): Promise<AdminProfileView> {
      if (await store.findByUserId(userId)) {
        throw new AdminProfileHttpError(
          409,
          "This account already has an admin profile",
        );
      }
      try {
        return toView(await store.create(userId, input));
      } catch (error) {
        if (error instanceof AdminProfileAlreadyExistsError) {
          throw new AdminProfileHttpError(
            409,
            "This account already has an admin profile",
          );
        }
        throw error;
      }
    },

    async getOwn(userId: string): Promise<AdminProfileView> {
      return toView(requireProfile(await store.findByUserId(userId)));
    },

    async getByAdminId(adminUserId: string): Promise<AdminProfileView> {
      return toView(requireProfile(await store.findByAdminId(adminUserId)));
    },

    async update(
      userId: string,
      input: UpdateAdminProfileInput,
    ): Promise<AdminProfileView> {
      const existing = requireProfile(await store.findByUserId(userId));
      if (existing.status === "DEACTIVATED") {
        throw new AdminProfileHttpError(
          409,
          "A deactivated admin profile cannot be updated",
        );
      }
      return toView(requireProfile(await store.update(userId, input)));
    },

    async deactivate(userId: string): Promise<void> {
      const result = await store.deactivate(userId);
      if (result === "not-found") {
        throw new AdminProfileHttpError(404, "Admin profile not found");
      }
      if (result === "already-deactivated") {
        throw new AdminProfileHttpError(
          409,
          "Admin profile is already deactivated",
        );
      }
      if (result === "last-active-admin") {
        throw new AdminProfileHttpError(
          409,
          "The last active admin profile cannot be deactivated",
        );
      }
    },
  };
}
