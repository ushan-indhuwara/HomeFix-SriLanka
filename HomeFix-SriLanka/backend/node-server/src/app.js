import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createAuthMiddleware } from './middleware/auth.js';
import { createAuthRateLimit } from './middleware/rate-limit.js';
import { createRequestLogger } from './middleware/request-logger.js';
import { createErrorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createUserRepository } from './repositories/user.repository.js';
import { createServiceRepository } from './repositories/service.repository.js';
import { createProviderRepository } from './repositories/provider.repository.js';
import { createRequestRepository } from './repositories/request.repository.js';
import { createQuotationRepository } from './repositories/quotation.repository.js';
import { createReviewRepository } from './repositories/review.repository.js';
import { createComplaintRepository } from './repositories/complaint.repository.js';
import { createAuditRepository } from './repositories/audit.repository.js';
import { createPasswordResetRepository } from './repositories/password-reset.repository.js';
import { createFavouriteRepository } from './repositories/favourite.repository.js';
import { createAuthService } from './services/auth.service.js';
import { createServiceCategoryService } from './services/service-category.service.js';
import { createProviderService } from './services/provider.service.js';
import { createFavouriteService } from './services/favourite.service.js';
import { createRequestService } from './services/request.service.js';
import { createQuotationService } from './services/quotation.service.js';
import { createBookingService } from './services/booking.service.js';
import { createReviewService } from './services/review.service.js';
import { createComplaintService } from './services/complaint.service.js';
import { createAdminService } from './services/admin.service.js';
import { createHealthController } from './controllers/health.controller.js';
import { createAuthController } from './controllers/auth.controller.js';
import { createServiceCategoryController } from './controllers/service-category.controller.js';
import { createProviderController } from './controllers/provider.controller.js';
import { createFavouriteController } from './controllers/favourite.controller.js';
import { createMarketplaceController } from './controllers/marketplace.controller.js';
import { createAdminController } from './controllers/admin.controller.js';
import { createApiRouter } from './routes/api.routes.js';

export function buildRepositories(collections) {
  return {
    userRepository: createUserRepository(collections.users),
    serviceRepository: createServiceRepository(collections.services),
    providerRepository: createProviderRepository(collections.providers),
    requestRepository: createRequestRepository(collections.requests),
    quotationRepository: createQuotationRepository(collections.quotations),
    reviewRepository: createReviewRepository(collections.reviews),
    complaintRepository: createComplaintRepository(collections.complaints),
    auditRepository: createAuditRepository(collections.audit),
    passwordResetRepository: createPasswordResetRepository(collections.passwordResets),
    favouriteRepository: createFavouriteRepository(collections.favourites),
  };
}

export function createApp({
  config,
  repositories,
  ping,
  logFn,
  logError,
  rateLimitOptions,
}) {
  const authService = createAuthService({
    userRepository: repositories.userRepository,
    passwordResetRepository: repositories.passwordResetRepository,
    favouriteRepository: repositories.favouriteRepository,
    providerRepository: repositories.providerRepository,
    auditRepository: repositories.auditRepository,
    jwtKey: config.jwtKey,
    jwtTtlSeconds: config.jwtTtlSeconds,
    exposeDevResetToken: Boolean(config.exposeDevResetToken),
  });
  const serviceCategoryService = createServiceCategoryService({
    serviceRepository: repositories.serviceRepository,
    auditRepository: repositories.auditRepository,
  });
  const providerService = createProviderService({
    providerRepository: repositories.providerRepository,
    auditRepository: repositories.auditRepository,
  });
  const favouriteService = createFavouriteService({
    favouriteRepository: repositories.favouriteRepository,
    providerRepository: repositories.providerRepository,
  });
  const requestService = createRequestService({
    requestRepository: repositories.requestRepository,
    serviceRepository: repositories.serviceRepository,
    providerRepository: repositories.providerRepository,
    quotationRepository: repositories.quotationRepository,
  });
  const quotationService = createQuotationService({
    quotationRepository: repositories.quotationRepository,
    requestRepository: repositories.requestRepository,
    providerRepository: repositories.providerRepository,
  });
  const bookingService = createBookingService({
    requestRepository: repositories.requestRepository,
    providerRepository: repositories.providerRepository,
  });
  const reviewService = createReviewService({
    reviewRepository: repositories.reviewRepository,
    requestRepository: repositories.requestRepository,
    providerRepository: repositories.providerRepository,
  });
  const complaintService = createComplaintService({
    complaintRepository: repositories.complaintRepository,
    auditRepository: repositories.auditRepository,
  });
  const adminService = createAdminService({
    userRepository: repositories.userRepository,
    providerRepository: repositories.providerRepository,
    requestRepository: repositories.requestRepository,
    complaintRepository: repositories.complaintRepository,
    reviewRepository: repositories.reviewRepository,
    auditRepository: repositories.auditRepository,
  });

  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.frontendOrigin }));
  app.use(express.json({ limit: '1mb' }));
  app.use(createRequestLogger(logFn));

  const apiRouter = createApiRouter({
    healthController: createHealthController({ ping }),
    authController: createAuthController({ authService }),
    serviceCategoryController: createServiceCategoryController({ serviceCategoryService }),
    providerController: createProviderController({ providerService }),
    favouriteController: createFavouriteController({ favouriteService }),
    marketplaceController: createMarketplaceController({
      requestService,
      quotationService,
      bookingService,
      reviewService,
      complaintService,
    }),
    adminController: createAdminController({ adminService, complaintService }),
    authMiddleware: createAuthMiddleware({
      jwtKey: config.jwtKey,
      userRepository: repositories.userRepository,
    }),
    authRateLimit: createAuthRateLimit(rateLimitOptions),
  });

  app.use('/api', apiRouter);
  app.use(notFoundHandler);
  app.use(createErrorHandler(logError));

  return { app, services: { authService } };
}
