import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { config } from "./config.js";
import { HttpError } from "./errors.js";
import { errorHandler } from "./middleware/error-handler.js";
import { adminWorkerRoutes, workerRoutes } from "./workers/worker.routes.js";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: config.CORS_ORIGIN.split(",").map((origin) => origin.trim()) }));
app.use(express.json({ limit: "32kb" }));
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
);

app.get("/health", (_request, response) => {
  response.json({ success: true, message: "Worker profile API is healthy" });
});
app.use("/api/workers", workerRoutes);
app.use("/api/admin/workers", adminWorkerRoutes);
app.use((_request, _response, next) => next(new HttpError(404, "Route not found")));
app.use(errorHandler);
