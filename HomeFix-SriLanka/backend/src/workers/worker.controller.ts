import type { NextFunction, Request, Response } from "express";
import { UserRole } from "@prisma/client";
import { HttpError } from "../errors.js";
import { workerService } from "./worker.service.js";
import {
  adminUpdateWorkerProfileSchema,
  createWorkerProfileSchema,
  updateWorkerProfileSchema,
  workerIdSchema,
} from "./worker.schemas.js";

const userId = (request: Request) => {
  if (!request.auth) {
    throw new HttpError(401, "Authentication is required");
  }
  return request.auth.userId;
};

function parseWorkerId(value: string) {
  const result = workerIdSchema.safeParse(value);
  if (!result.success) {
    throw new HttpError(400, "workerId must be a positive integer");
  }
  return result.data;
}

function workerIdParam(request: Request) {
  const value = request.params.workerId;
  return parseWorkerId(typeof value === "string" ? value : "");
}

function endpoint(handler: (request: Request, response: Response) => Promise<void>) {
  return (request: Request, response: Response, next: NextFunction): void => {
    void handler(request, response).catch(next);
  };
}

export const workerController = {
  create: endpoint(async (request, response) => {
    const input = createWorkerProfileSchema.parse(request.body);
    const data = await workerService.create(userId(request), input);
    response.status(201).json({ success: true, message: "Worker profile created successfully", data });
  }),

  getOwn: endpoint(async (request, response) => {
    const data = await workerService.getOwn(userId(request));
    response.json({ success: true, message: "Worker profile retrieved successfully", data });
  }),

  getPublic: endpoint(async (request, response) => {
    const data = await workerService.getPublic(workerIdParam(request));
    response.json({ success: true, message: "Worker profile retrieved successfully", data });
  }),

  updateOwn: endpoint(async (request, response) => {
    const input = updateWorkerProfileSchema.parse(request.body);
    const data = await workerService.updateOwn(userId(request), input);
    response.json({ success: true, message: "Worker profile updated successfully", data });
  }),

  deactivateOwn: endpoint(async (request, response) => {
    await workerService.deactivateOwn(userId(request));
    response.json({ success: true, message: "Worker profile deactivated successfully" });
  }),

  getForAdmin: endpoint(async (request, response) => {
    const data = await workerService.getForAdmin(workerIdParam(request));
    response.json({ success: true, message: "Worker profile retrieved successfully", data });
  }),

  updateForAdmin: endpoint(async (request, response) => {
    const input = adminUpdateWorkerProfileSchema.parse(request.body);
    const data = await workerService.updateForAdmin(
      workerIdParam(request),
      input,
    );
    response.json({ success: true, message: "Worker profile moderated successfully", data });
  }),
};

export const workerRole = UserRole.WORKER;
