package lk.homefix.api.admin;

import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lk.homefix.api.auth.UserAccount;
import lk.homefix.api.auth.UserAccountRepository;
import lk.homefix.api.auth.UserRole;
import lk.homefix.api.common.ApiException;
import lk.homefix.api.common.ApiResponse;
import lk.homefix.api.common.AuditEvent;
import lk.homefix.api.common.AuditEventRepository;
import lk.homefix.api.marketplace.Complaint;
import lk.homefix.api.marketplace.ComplaintRepository;
import lk.homefix.api.marketplace.Review;
import lk.homefix.api.marketplace.ReviewRepository;
import lk.homefix.api.marketplace.ServiceRequest;
import lk.homefix.api.marketplace.ServiceRequestRepository;
import lk.homefix.api.provider.ProviderProfile;
import lk.homefix.api.provider.ProviderProfileRepository;
import lk.homefix.api.provider.VerificationStatus;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {
    private final MongoTemplate mongo;
    private final UserAccountRepository users;
    private final ProviderProfileRepository providers;
    private final ServiceRequestRepository requests;
    private final ComplaintRepository complaints;
    private final ReviewRepository reviews;
    private final AuditEventRepository audit;

    public AdminController(
            MongoTemplate mongo, UserAccountRepository users, ProviderProfileRepository providers,
            ServiceRequestRepository requests, ComplaintRepository complaints,
            ReviewRepository reviews, AuditEventRepository audit) {
        this.mongo = mongo;
        this.users = users;
        this.providers = providers;
        this.requests = requests;
        this.complaints = complaints;
        this.reviews = reviews;
        this.audit = audit;
    }

    @GetMapping("/dashboard")
    public ApiResponse<Map<String, Long>> dashboard() {
        return ApiResponse.success("Platform summary", Map.of(
                "users", users.count(),
                "customers", mongo.count(Query.query(Criteria.where("role").is(UserRole.CUSTOMER)), UserAccount.class),
                "providers", mongo.count(Query.query(Criteria.where("role").is(UserRole.PROVIDER)), UserAccount.class),
                "verificationPending", mongo.count(Query.query(
                        Criteria.where("verificationStatus").is(VerificationStatus.PENDING)), ProviderProfile.class),
                "requests", requests.count(),
                "bookings", mongo.count(Query.query(Criteria.where("booking").exists(true)), ServiceRequest.class),
                "completedBookings", mongo.count(Query.query(
                        Criteria.where("booking.status").is(lk.homefix.api.marketplace.BookingStatus.COMPLETED)),
                        ServiceRequest.class),
                "complaintsOpen", mongo.count(Query.query(
                        Criteria.where("status").in("OPEN", "INVESTIGATING")), Complaint.class)));
    }

    @GetMapping("/users")
    public ApiResponse<List<AdminUserView>> users(
            @RequestParam(required = false) UserRole role,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String query) {
        String normalized = query == null ? null : query.trim().toLowerCase();
        return ApiResponse.success("Accounts",
                users.findAll().stream()
                        .filter(user -> role == null || user.getRole() == role)
                        .filter(user -> active == null || user.isActive() == active)
                        .filter(user -> normalized == null || normalized.isBlank()
                                || user.getEmail().contains(normalized)
                                || (user.getDisplayName() != null
                                    && user.getDisplayName().toLowerCase().contains(normalized)))
                        .map(AdminUserView::from)
                        .toList());
    }

    @PatchMapping("/users/{id}")
    public ApiResponse<AdminUserView> updateUser(
            @AuthenticationPrincipal Jwt jwt, @PathVariable String id, @Valid @RequestBody UserAction input) {
        UserAccount user = users.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Account not found"));
        if (input.active() == null && input.role() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Provide an account status or role change");
        }
        if (id.equals(jwt.getSubject()) && (Boolean.FALSE.equals(input.active())
                || (input.role() != null && input.role() != UserRole.ADMIN))) {
            throw new ApiException(HttpStatus.CONFLICT, "You cannot deactivate or demote your own admin account");
        }
        if (user.getRole() == UserRole.ADMIN && user.isActive()
                && ((Boolean.FALSE.equals(input.active()))
                    || (input.role() != null && input.role() != UserRole.ADMIN))) {
            long otherActiveAdmins = users.findAll().stream()
                    .filter(candidate -> !candidate.getId().equals(id)
                            && candidate.getRole() == UserRole.ADMIN && candidate.isActive())
                    .count();
            if (otherActiveAdmins == 0) {
                throw new ApiException(HttpStatus.CONFLICT, "The last active admin account cannot be disabled or demoted");
            }
        }
        if (input.active() != null) {
            user.setActive(input.active());
        }
        if (input.role() != null) {
            user.setRole(input.role());
        }
        UserAccount saved = users.save(user);
        audit.save(new AuditEvent(jwt.getSubject(), "ACCOUNT_UPDATED", "USER", id, input.reason().trim()));
        return ApiResponse.success("Account updated", AdminUserView.from(saved));
    }

    @GetMapping("/complaints")
    public ApiResponse<List<Complaint>> complaints(
            @RequestParam(required = false) String status) {
        return ApiResponse.success("Complaints",
                complaints.findAll().stream()
                        .filter(item -> status == null || item.getStatus().equalsIgnoreCase(status))
                        .toList());
    }

    @GetMapping("/reviews")
    public ApiResponse<List<Review>> reviews(
            @RequestParam(required = false) Boolean visible) {
        return ApiResponse.success("Reviews",
                reviews.findAll().stream()
                        .filter(review -> visible == null || review.isVisible() == visible)
                        .toList());
    }

    @PatchMapping("/reviews/{id}/visibility")
    public ApiResponse<Review> moderateReview(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable String id,
            @Valid @RequestBody ReviewModeration input) {
        Review review = reviews.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Review not found"));
        review.moderate(input.visible(), input.reason().trim(), jwt.getSubject());
        Review saved = reviews.save(review);
        refreshRating(saved.getProviderId());
        audit.save(new AuditEvent(jwt.getSubject(), "REVIEW_MODERATED", "REVIEW", id, input.reason().trim()));
        return ApiResponse.success("Review moderation updated", saved);
    }

    @GetMapping("/audit")
    public ApiResponse<List<AuditEvent>> auditEvents(
            @RequestParam(required = false) String action,
            @RequestParam(defaultValue = "100") int limit) {
        int boundedLimit = Math.max(1, Math.min(limit, 500));
        Query query = new Query().with(Sort.by(Sort.Direction.DESC, "occurredAt")).limit(boundedLimit);
        if (action != null && !action.isBlank()) {
            query.addCriteria(Criteria.where("action").is(action.trim()));
        }
        return ApiResponse.success("Audit history", mongo.find(query, AuditEvent.class));
    }

    private void refreshRating(String providerId) {
        ProviderProfile provider = providers.findById(providerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Provider not found"));
        List<Review> eligible = reviews.findByProviderIdAndVisibleTrueOrderByCreatedAtDesc(providerId);
        provider.setRatingSummary(
                eligible.stream().mapToInt(Review::getRating).average().orElse(0), eligible.size());
        providers.save(provider);
    }

    public record UserAction(Boolean active, UserRole role, @NotBlank @Size(max = 500) String reason) {}
    public record ReviewModeration(boolean visible, @NotBlank @Size(max = 500) String reason) {}
    public record AdminUserView(
            String id, String email, UserRole role, String displayName, String phoneNumber,
            boolean active, java.time.Instant createdAt) {
        static AdminUserView from(UserAccount user) {
            return new AdminUserView(user.getId(), user.getEmail(), user.getRole(),
                    user.getDisplayName(), user.getPhoneNumber(), user.isActive(), user.getCreatedAt());
        }
    }
}
