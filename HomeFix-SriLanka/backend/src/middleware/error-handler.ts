import { Prisma } from "@prisma/client";
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError } from "../errors.js";

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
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

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      response.status(409).json({
        success: false,
        message: "A worker profile already uses one of the provided unique values",
      });
      return;
    }
    if (error.code === "P2003" || error.code === "P2025") {
      response.status(404).json({
        success: false,
        message: "The referenced account, category, or worker profile was not found",
      });
      return;
    }
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
    response.status(400).json({ success: false, message: "The request contains invalid data" });
    return;
  }

  if (error instanceof HttpError) {
    response.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.details === undefined ? {} : { errors: error.details }),
    });
    return;
  }

  console.error("Unhandled request error", error);
  response.status(500).json({ success: false, message: "An unexpected server error occurred" });
};
