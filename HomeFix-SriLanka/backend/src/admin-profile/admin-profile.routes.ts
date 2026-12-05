import { Router } from "express";
import type {
  ErrorRequestHandler,
  Request,
  RequestHandler,
} from "express";
import { z } from "zod";
import { AdminProfileHttpError } from "./admin-profile.errors.js";
import {
  adminProfileIdSchema,
  createAdminProfileSchema,
  updateAdminProfileSchema,
} from "./admin-profile.schemas.js";
import { createAdminProfileService } from "./admin-profile.service.js";
import type { AdminProfileStore } from "./admin-profile.types.js";

export interface AdminProfileRouterDependencies {
  store: AdminProfileStore;
  authenticate: RequestHandler;
  requireAdmin: RequestHandler;
  getAuthenticatedUserId(request: Request): string;
}

function endpoint(
  handler: (request: Request, response: Parameters<RequestHandler>[1]) => Promise<void>,
): RequestHandler {
  return (request, response, next) => {
    void handler(request, response).catch(next);
  };
}

function authenticatedUserId(
  request: Request,
  getUserId: (request: Request) => string,
): string {
  try {
    return z.uuid().parse(getUserId(request));
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new AdminProfileHttpError(
        401,
        "The authenticated account identity is invalid",
      );
    }
    throw error;
  }
}

export function createAdminProfileRouter(
  dependencies: AdminProfileRouterDependencies,
): Router {
  const router = Router();
  const service = createAdminProfileService(dependencies.store);
  const adminOnly = [dependencies.authenticate, dependencies.requireAdmin];

  router.post(
    "/profile",
    ...adminOnly,
    endpoint(async (request, response) => {
      const input = createAdminProfileSchema.parse(request.body);
      const data = await service.create(
        authenticatedUserId(request, dependencies.getAuthenticatedUserId),
        input,
      );
      response
        .status(201)
        .json({ success: true, message: "Admin profile created successfully", data });
    }),
  );

  router.get(
    "/profile/me",
    ...adminOnly,
    endpoint(async (request, response) => {
      const data = await service.getOwn(
        authenticatedUserId(request, dependencies.getAuthenticatedUserId),
      );
      response.json({
        success: true,
        message: "Admin profile retrieved successfully",
        data,
      });
    }),
  );

  router.put(
    "/profile/me",
    ...adminOnly,
    endpoint(async (request, response) => {
      const input = updateAdminProfileSchema.parse(request.body);
      const data = await service.update(
        authenticatedUserId(request, dependencies.getAuthenticatedUserId),
        input,
      );
      response.json({
        success: true,
        message: "Admin profile updated successfully",
        data,
      });
    }),
  );

  router.delete(
    "/profile/me",
    ...adminOnly,
    endpoint(async (request, response) => {
      await service.deactivate(
        authenticatedUserId(request, dependencies.getAuthenticatedUserId),
      );
      response.json({
        success: true,
        message: "Admin profile deactivated successfully",
      });
    }),
  );

  router.get(
    "/profile/:adminId",
    ...adminOnly,
    endpoint(async (request, response) => {
      const adminId = adminProfileIdSchema.parse(request.params.adminId);
      const data = await service.getByAdminId(adminId);
      response.json({
        success: true,
        message: "Admin profile retrieved successfully",
        data,
      });
    }),
  );

  const moduleErrorHandler: ErrorRequestHandler = (
    error,
    _request,
    response,
    next,
  ) => {
    if (error instanceof AdminProfileHttpError) {
      response.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
      return;
    }
    next(error);
  };
  router.use(moduleErrorHandler);

  return router;
}
