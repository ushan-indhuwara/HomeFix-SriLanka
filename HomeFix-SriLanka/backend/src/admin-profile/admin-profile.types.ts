export type AdminProfileStatus = "ACTIVE" | "DEACTIVATED";

export interface AdminAccountSummary {
  id: string;
  email: string;
  role: "ADMIN";
  createdAt: Date;
}

export interface AdminProfileRecord {
  id: string;
  userId: string;
  fullName: string;
  profilePhotoUrl: string | null;
  displayName: string | null;
  jobTitle: string | null;
  department: string | null;
  status: AdminProfileStatus;
  createdAt: Date;
  updatedAt: Date;
  user: AdminAccountSummary;
}

export interface CreateAdminProfileInput {
  fullName: string;
  profilePhotoUrl?: string | null;
  displayName?: string | null;
  jobTitle?: string | null;
  department?: string | null;
}

export type UpdateAdminProfileInput = Partial<CreateAdminProfileInput>;

export interface AdminProfileStore {
  findByUserId(userId: string): Promise<AdminProfileRecord | null>;
  findByAdminId(adminUserId: string): Promise<AdminProfileRecord | null>;
  create(userId: string, input: CreateAdminProfileInput): Promise<AdminProfileRecord>;
  update(
    userId: string,
    input: UpdateAdminProfileInput,
  ): Promise<AdminProfileRecord | null>;
  deactivate(
    userId: string,
  ): Promise<"deactivated" | "already-deactivated" | "last-active-admin" | "not-found">;
}

export interface AdminProfileView {
  id: string;
  userId: string;
  fullName: string;
  profilePhotoUrl: string | null;
  displayName: string | null;
  jobTitle: string | null;
  department: string | null;
  status: AdminProfileStatus;
  createdAt: Date;
  updatedAt: Date;
  account: AdminAccountSummary;
}
