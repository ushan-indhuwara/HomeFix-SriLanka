package lk.homefix.api.marketplace;

import java.time.Instant;
import java.util.List;

import jakarta.validation.Valid;
import lk.homefix.api.auth.UserAccountRepository;
import lk.homefix.api.common.ApiException;
import lk.homefix.api.common.ApiResponse;
import lk.homefix.api.common.AuditEvent;
import lk.homefix.api.common.AuditEventRepository;
import lk.homefix.api.marketplace.MarketplaceModels.ComplaintDecision;
import lk.homefix.api.marketplace.MarketplaceModels.CreateComplaint;
import lk.homefix.api.provider.ProviderProfileRepository;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class ComplaintController {
    private final ComplaintRepository complaints;
    private final ServiceRequestRepository requests;
    private final ReviewRepository reviews;
    private final ProviderProfileRepository providers;
    private final UserAccountRepository users;
    private final MongoTemplate mongo;
    private final AuditEventRepository audit;

    public ComplaintController(
            ComplaintRepository complaints, ServiceRequestRepository requests,
            ReviewRepository reviews, ProviderProfileRepository providers,
            UserAccountRepository users, MongoTemplate mongo, AuditEventRepository audit) {
        this.complaints = complaints;
        this.requests = requests;
        this.reviews = reviews;
        this.providers = providers;
        this.users = users;
        this.mongo = mongo;
        this.audit = audit;
    }

    @PostMapping("/complaints")
    @PreAuthorize("hasAnyRole('CUSTOMER','PROVIDER')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ComplaintView> create(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateComplaint input) {
        validateTarget(jwt.getSubject(), input);
        Complaint saved = complaints.save(new Complaint(
                jwt.getSubject(), input.targetType(), input.targetId(),
                input.reason().trim(), input.evidenceUrls()));
        audit.save(new AuditEvent(jwt.getSubject(), "COMPLAINT_CREATED", "COMPLAINT", saved.getId(), null));
        return ApiResponse.success("Complaint submitted", ComplaintView.from(saved, jwt.getSubject()));
    }

    @GetMapping("/complaints/mine")
    @PreAuthorize("hasAnyRole('CUSTOMER','PROVIDER')")
    public ApiResponse<List<ComplaintView>> mine(@AuthenticationPrincipal Jwt jwt) {
        return ApiResponse.success("Your complaints",
                mongo.find(Query.query(Criteria.where("reporterId").is(jwt.getSubject())), Complaint.class)
                        .stream().map(complaint -> ComplaintView.from(complaint, jwt.getSubject())).toList());
    }

    private void validateTarget(String reporterId, CreateComplaint input) {
        switch (input.targetType()) {
            case "BOOKING" -> {
                ServiceRequest request = mongo.findOne(
                        Query.query(Criteria.where("booking.id").is(input.targetId())), ServiceRequest.class);
                boolean involved = request != null && request.getBooking() != null
                        && (reporterId.equals(request.getBooking().getCustomerId())
                            || providers.findById(request.getBooking().getProviderId())
                                .map(profile -> reporterId.equals(profile.getUserId())).orElse(false));
                if (!involved) {
                    throw new ApiException(HttpStatus.NOT_FOUND, "Booking not found");
                }
            }

            case "REVIEW" -> {
                Review review = reviews.findById(input.targetId())
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Review not found"));
                if (!review.isVisible()) {
                    throw new ApiException(HttpStatus.CONFLICT, "That review is not available for reporting");
                }
            }
            case "PROVIDER" -> providers.findById(input.targetId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Provider not found"));
            case "ACCOUNT" -> users.findById(input.targetId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Account not found"));
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Unsupported complaint target");
        }
    }

    public record ComplaintView(
            String id, String targetType, String reason, String status, String outcome,
            List<ComplaintHistoryView> history, Instant createdAt, Instant updatedAt) {
        static ComplaintView from(Complaint complaint, String reporterId) {
            return new ComplaintView(complaint.getId(), complaint.getTargetType(),
                    complaint.getReason(), complaint.getStatus(), complaint.getOutcome(),
                    complaint.getHistory().stream()
                            .map(item -> new ComplaintHistoryView(
                                    item.status(), item.changedBy().equals(reporterId) ? "YOU" : "ADMIN",
                                    item.notes(), item.changedAt()))
                            .toList(),
                    complaint.getCreatedAt(), complaint.getUpdatedAt());
        }
    }

    public record ComplaintHistoryView(String status, String changedByRole, String notes, Instant changedAt) {}

    @PutMapping("/admin/complaints/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Complaint> decide(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable String id,
            @Valid @RequestBody ComplaintDecision input) {
        Complaint complaint = complaints.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Complaint not found"));
        if (complaint.getStatus().equals("RESOLVED") || complaint.getStatus().equals("DISMISSED")) {
            throw new ApiException(HttpStatus.CONFLICT, "This complaint is already closed");
        }
        if (!input.status().equals("INVESTIGATING")
                && (input.outcome() == null || input.outcome().isBlank())) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "A resolution or dismissal outcome is required to close a complaint");
        }
        complaint.investigate(input.status(), input.notes().trim(),
                input.outcome() == null ? null : input.outcome().trim(), jwt.getSubject());
        Complaint saved = complaints.save(complaint);
        audit.save(new AuditEvent(jwt.getSubject(), "COMPLAINT_UPDATED", "COMPLAINT",
                id, input.status() + ": " + input.notes().trim()));
        return ApiResponse.success("Complaint updated", saved);
    }
}
