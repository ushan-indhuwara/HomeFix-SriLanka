import assert from "node:assert/strict";
import type { Server } from "node:http";
import { after, before, test } from "node:test";
import express from "express";
import type { Request, RequestHandler } from "express";
import { ZodError } from "zod";
import {
  AdminProfileAlreadyExistsError,
  AdminProfileHttpError,
} from "./admin-profile.errors.js";
import { createAdminProfileRouter } from "./admin-profile.routes.js";
import type {
  AdminProfileRecord,
  AdminProfileStore,
  CreateAdminProfileInput,
  UpdateAdminProfileInput,
} from "./admin-profile.types.js";

const adminUserId = "11111111-1111-4111-8111-111111111111";
const otherAdminUserId = "22222222-2222-4222-8222-222222222222";
const nonAdminUserId = "33333333-3333-4333-8333-333333333333";

interface TestPrincipal {
  userId: string;
  role: "ADMIN" | "CLIENT";
}

const principals = new WeakMap<Request, TestPrincipal>();

function profile(
  userId: string,
  overrides: Partial<AdminProfileRecord> = {},
): AdminProfileRecord {
  const now = new Date("2026-10-09T06:00:00.000Z");
  return {
    id: userId === adminUserId
      ? "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
      : "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    userId,
    fullName: "Admin User",
    profilePhotoUrl: null,
    displayName: null,
    jobTitle: null,
    department: null,
    status: "ACTIVE",
    createdAt: now,
    updatedAt: now,
    user: {
      id: userId,
      email: userId === adminUserId ? "admin@example.test" : "other@example.test",
      role: "ADMIN",
      createdAt: now,
    },
    ...overrides,
  };
}

function createStore(
  seed: AdminProfileRecord[] = [],
): AdminProfileStore {
  const profiles = new Map(seed.map((record) => [record.userId, record]));

  return {
    async findByUserId(userId) {
      return profiles.get(userId) ?? null;
    },
    async findByAdminId(adminUserIdToFind) {
      return profiles.get(adminUserIdToFind) ?? null;
    },
    async create(userId, input: CreateAdminProfileInput) {
      if (profiles.has(userId)) {
        throw new AdminProfileAlreadyExistsError();
      }
      const created = profile(userId, {
        ...input,
        profilePhotoUrl: input.profilePhotoUrl ?? null,
        displayName: input.displayName ?? null,
        jobTitle: input.jobTitle ?? null,
        department: input.department ?? null,
      });
      profiles.set(userId, created);
      return created;
    },
    async update(userId, input: UpdateAdminProfileInput) {
      const existing = profiles.get(userId);
      if (!existing) {
        return null;
      }
      const updated = { ...existing, ...input, updatedAt: new Date() };
      profiles.set(userId, updated);
      return updated;
    },
    async deactivate(userId) {
      const existing = profiles.get(userId);
      if (!existing) {
        return "not-found";
      }
      if (existing.status === "DEACTIVATED") {
        return "already-deactivated";
      }
      const activeAdmins = [...profiles.values()].filter(
        (item) => item.status === "ACTIVE",
      ).length;
      if (activeAdmins <= 1) {
        return "last-active-admin";
      }
      profiles.set(userId, { ...existing, status: "DEACTIVATED" });
      return "deactivated";
    },
  };
}

const authenticate: RequestHandler = (request, _response, next) => {
  const token = request.header("authorization")?.replace(/^Bearer /, "");
  if (!token) {
    next(new AdminProfileHttpError(401, "A valid bearer access token is required"));
    return;
  }
  const principal =
    token === "admin"
      ? { userId: adminUserId, role: "ADMIN" as const }
      : token === "other-admin"
        ? { userId: otherAdminUserId, role: "ADMIN" as const }
        : token === "client"
          ? { userId: nonAdminUserId, role: "CLIENT" as const }
          : undefined;
  if (!principal) {
    next(new AdminProfileHttpError(401, "The access token is invalid or expired"));
    return;
  }
  principals.set(request, principal);
  next();
};

const requireAdmin: RequestHandler = (request, _response, next) => {
  const principal = principals.get(request);
  if (!principal) {
    next(new AdminProfileHttpError(401, "Authentication is required"));
  } else if (principal.role !== "ADMIN") {
    next(new AdminProfileHttpError(403, "You do not have permission to perform this action"));
  } else {
    next();
  }
};

let server: Server;
let baseUrl: string;

async function startServer(store: AdminProfileStore): Promise<void> {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  const app = express();
  app.use(express.json());
  app.use(
    "/api/admin",
    createAdminProfileRouter({
      store,
      authenticate,
      requireAdmin,
      getAuthenticatedUserId(request) {
        const principal = principals.get(request);
        if (!principal) {
          throw new AdminProfileHttpError(401, "Authentication is required");
        }
        return principal.userId;
      },
    }),
  );
  app.use(
    (
      error: unknown,
      _request: Request,
      response: express.Response,
      _next: express.NextFunction,
    ) => {
      if (error instanceof ZodError) {
        response.status(400).json({
          success: false,
          message: "Request validation failed",
          errors: error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
        return;
      }
      if (error instanceof AdminProfileHttpError) {
        response
          .status(error.statusCode)
          .json({ success: false, message: error.message });
        return;
      }
      response.status(500).json({
        success: false,
        message: "An unexpected server error occurred",
      });
    },
  );

  server = app.listen(0);
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test server did not bind to a TCP port");
  }
  baseUrl = `http://127.0.0.1:${address.port}/api/admin/profile`;
}

before(async () => {
  await startServer(createStore());
});

after(async () => {
  if (!server) {
    return;
  }
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

async function send(
  path: string,
  method: string,
  token?: string,
  body?: unknown,
): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

test("creates an admin profile for the verified administrator", async () => {
  const response = await send("", "POST", "admin", {
    fullName: "Ada Admin",
    jobTitle: "Platform Administrator",
  });
  const result = await response.json();
  assert.equal(response.status, 201);
  assert.equal(result.data.userId, adminUserId);
  assert.equal(result.data.fullName, "Ada Admin");
  assert.equal(result.data.account.email, "admin@example.test");
  assert.equal("passwordHash" in result.data.account, false);
});

test("retrieves the authenticated administrator's profile", async () => {
  await startServer(createStore([profile(adminUserId)]));
  const response = await send("/me", "GET", "admin");
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.data.account.role, "ADMIN");
});

test("retrieves another profile by its administrator User UUID", async () => {
  await startServer(createStore([profile(otherAdminUserId)]));
  const response = await send(`/${otherAdminUserId}`, "GET", "admin");
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.data.userId, otherAdminUserId);
});

test("updates permitted profile fields", async () => {
  await startServer(createStore([profile(adminUserId)]));
  const response = await send("/me", "PUT", "admin", {
    displayName: "Ada",
    profilePhotoUrl: "https://example.test/admin.png",
  });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.data.displayName, "Ada");
  assert.equal(result.data.profilePhotoUrl, "https://example.test/admin.png");
});

test("rejects requests without authentication", async () => {
  const response = await send("/me", "GET");
  assert.equal(response.status, 401);
});

test("rejects authenticated non-admin users", async () => {
  const response = await send("/me", "GET", "client");
  assert.equal(response.status, 403);
});

test("prevents duplicate profile creation", async () => {
  await startServer(createStore([profile(adminUserId)]));
  const response = await send("", "POST", "admin", { fullName: "Ada Admin" });
  assert.equal(response.status, 409);
});

test("maps a concurrent duplicate create to conflict", async () => {
  const baseStore = createStore();
  const racingStore: AdminProfileStore = {
    ...baseStore,
    async create() {
      throw new AdminProfileAlreadyExistsError();
    },
  };
  await startServer(racingStore);
  const response = await send("", "POST", "admin", { fullName: "Ada Admin" });
  assert.equal(response.status, 409);
});

test("rejects role and protected account fields", async () => {
  await startServer(createStore([profile(adminUserId)]));
  const response = await send("/me", "PUT", "admin", {
    role: "CLIENT",
    userId: otherAdminUserId,
    verificationStatus: "VERIFIED",
  });
  assert.equal(response.status, 400);
});

test("rejects invalid profile data", async () => {
  const response = await send("", "POST", "admin", {
    fullName: "A",
    profilePhotoUrl: "ftp://example.test/photo.png",
  });
  assert.equal(response.status, 400);
});

test("returns not found for missing profiles", async () => {
  await startServer(createStore());
  const response = await send("/me", "GET", "admin");
  const result = await response.json();
  assert.equal(response.status, 404);
  assert.equal(result.success, false);
});

test("prevents deactivating the last active admin profile", async () => {
  await startServer(createStore([profile(adminUserId)]));
  const response = await send("/me", "DELETE", "admin");
  assert.equal(response.status, 409);
});

test("allows an admin profile to be deactivated when another remains active", async () => {
  await startServer(
    createStore([profile(adminUserId), profile(otherAdminUserId)]),
  );
  const response = await send("/me", "DELETE", "admin");
  assert.equal(response.status, 200);
});

test("validates the administrator ID path parameter", async () => {
  const response = await send("/not-a-uuid", "GET", "admin");
  assert.equal(response.status, 400);
});
