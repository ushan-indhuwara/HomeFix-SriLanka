import { Router } from "express";
import { UserRole } from "@prisma/client";
import { authenticate, requireRoles } from "../middleware/auth.js";
import { workerController } from "./worker.controller.js";

export const workerRoutes = Router();

workerRoutes.post(
  "/profile",
  authenticate,
  requireRoles(UserRole.WORKER),
  workerController.create,
);
workerRoutes.get(
  "/profile/me",
  authenticate,
  requireRoles(UserRole.WORKER),
  workerController.getOwn,
);
workerRoutes.put(
  "/profile/me",
  authenticate,
  requireRoles(UserRole.WORKER),
  workerController.updateOwn,
);
workerRoutes.delete(
  "/profile/me",
  authenticate,
  requireRoles(UserRole.WORKER),
  workerController.deactivateOwn,
);
workerRoutes.get("/:workerId", workerController.getPublic);

export const adminWorkerRoutes = Router();

adminWorkerRoutes.use(authenticate, requireRoles(UserRole.ADMIN));
adminWorkerRoutes.get("/:workerId", workerController.getForAdmin);
adminWorkerRoutes.patch("/:workerId", workerController.updateForAdmin);
