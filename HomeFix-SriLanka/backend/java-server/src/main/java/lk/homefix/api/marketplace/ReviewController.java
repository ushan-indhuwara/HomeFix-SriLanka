package lk.homefix.api.marketplace;

import java.util.List;

import jakarta.validation.Valid;
import lk.homefix.api.auth.UserRole;
import lk.homefix.api.common.ApiException;
import lk.homefix.api.common.ApiResponse;
import lk.homefix.api.marketplace.MarketplaceModels.CreateReview;
import lk.homefix.api.provider.ProviderProfile;
import lk.homefix.api.provider.ProviderProfileRepository;
import lk.homefix.api.provider.VerificationStatus;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class ReviewController {
    private final ServiceRequestRepository requests;
    private final ReviewRepository reviews;
    private final ProviderProfileRepository providers;
    private final lk.homefix.api.common.AuditEventRepository audit;
    private final org.springframework.data.mongodb.core.MongoTemplate mongo;
    private final lk.homefix.api.auth.UserAccountRepository users;

    public ReviewController(
            ServiceRequestRepository requests, ReviewRepository reviews,
            ProviderProfileRepository providers, lk.homefix.api.common.AuditEventRepository audit,
            org.springframework.data.mongodb.core.MongoTemplate mongo,
            lk.homefix.api.auth.UserAccountRepository users) {
        this.requests = requests;
        this.reviews = reviews;
        this.providers = providers;
        this.audit = audit;
        this.mongo = mongo;
        this.users = users;
    }

    @PostMapping("/reviews")
    @PreAuthorize("hasRole('CUSTOMER')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ReviewView> create(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateReview input) {
        users.findById(jwt.getSubject())
                .filter(user -> user.isActive() && user.getRole() == lk.homefix.api.auth.UserRole.CUSTOMER)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Account is unavailable"));
        ServiceRequest request = mongo.findOne(
                org.springframework.data.mongodb.core.query.Query.query(
                        org.springframework.data.mongodb.core.query.Criteria.where("booking.id")
                                .is(input.bookingId())), ServiceRequest.class);
        if (request == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Booking not found");
        }
        ServiceRequest.BookingRecord booking = request.getBooking();
        if (!booking.getCustomerId().equals(jwt.getSubject())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Booking not found");
        }
        if (booking.getStatus() != BookingStatus.COMPLETED) {
            throw new ApiException(HttpStatus.CONFLICT, "A review is available only after completion is confirmed");
        }
        Review review;
        try {
            review = reviews.save(new Review(
                    booking.getId(), booking.getProviderId(), jwt.getSubject(),
                    input.rating(), input.comment() == null ? null : input.comment().trim()));
        } catch (DuplicateKeyException duplicate) {
            throw new ApiException(HttpStatus.CONFLICT, "A review already exists for this booking");
        }
        refreshRating(booking.getProviderId());
        audit.save(new lk.homefix.api.common.AuditEvent(
                jwt.getSubject(), "REVIEW_CREATED", "REVIEW", review.getId(), null));
        return ApiResponse.success("Review submitted", view(review));
    }

    @GetMapping("/providers/{providerId}/reviews")
    public ApiResponse<List<ReviewView>> providerReviews(@PathVariable String providerId) {
        providers.findById(providerId)
                .filter(profile -> profile.getVerificationStatus() == VerificationStatus.APPROVED)
                .filter(profile -> users.findById(profile.getUserId())
                        .filter(user -> user.isActive()
                                && user.getRole() == lk.homefix.api.auth.UserRole.PROVIDER).isPresent())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Provider not found"));
        return ApiResponse.success("Provider reviews",
                reviews.findByProviderIdAndVisibleTrueOrderByCreatedAtDesc(providerId)
                        .stream().map(this::view).toList());
    }

    private void refreshRating(String providerId) {
        ProviderProfile provider = providers.findById(providerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Provider not found"));
        List<Review> eligible = reviews.findByProviderIdAndVisibleTrueOrderByCreatedAtDesc(providerId);
        double average = eligible.stream().mapToInt(Review::getRating).average().orElse(0);
        provider.setRatingSummary(average, eligible.size());
        providers.save(provider);
    }

    private ReviewView view(Review review) {
        return new ReviewView(review.getId(), review.getRating(), review.getComment(), review.getCreatedAt());
    }

    public record ReviewView(String id, int rating, String comment, java.time.Instant createdAt) {}
}
