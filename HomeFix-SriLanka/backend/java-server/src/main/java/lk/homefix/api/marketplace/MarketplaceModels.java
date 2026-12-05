package lk.homefix.api.marketplace;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class MarketplaceModels {
    private MarketplaceModels() {}

    public record CreateRequest(
            @NotBlank String categoryId,
            @NotBlank @Size(max = 3000) String description,
            @NotBlank @Size(max = 100) String area,
            @NotBlank @Size(max = 300) String address,
            @NotNull ContactPreference contactPreference,
            @NotNull @FutureOrPresent LocalDateTime preferredDateTime,
            @Size(max = 5) List<@NotBlank @jakarta.validation.constraints.Pattern(regexp = "https?://.+")
                    @Size(max = 2048) String> photoUrls) {}

    public record RequestView(
            String id, String categoryId, String description, String area, String address,
            ContactPreference contactPreference,
            LocalDateTime preferredDateTime, List<String> photoUrls, RequestStatus status,
            String acceptedQuotationId, Instant createdAt) {}

    public record QuotationInput(
            @NotNull @DecimalMin(value = "1.00") BigDecimal priceLkr,
            @NotBlank @Size(max = 3000) String workScope,
            @NotNull @FutureOrPresent LocalDateTime proposedDateTime,
            @Size(max = 1000) String notes,
            @NotNull @Future Instant expiresAt) {}

    public record QuotationView(
            String id, String requestId, String providerId, BigDecimal priceLkr,
            String workScope, LocalDateTime proposedDateTime, String notes,
            Instant expiresAt, QuotationStatus status, Instant createdAt, Instant updatedAt) {
        public static QuotationView from(Quotation quote) {
            return new QuotationView(quote.getId(), quote.getRequestId(), quote.getProviderId(),
                    quote.getPriceLkr(), quote.getWorkScope(), quote.getProposedDateTime(),
                    quote.getNotes(), quote.getExpiresAt(), quote.getStatus(),
                    quote.getCreatedAt(), quote.getUpdatedAt());
        }
    }

    public record BookingView(
            String id, String requestId, String categoryId, String description, String area,
            String address, ContactPreference contactPreference, String customerContact,
            LocalDateTime preferredDateTime, BookingStatus status,
            QuotationView quotation, List<BookingHistoryView> history,
            Instant createdAt, Instant completedAt) {}

    public record BookingHistoryView(
            BookingStatus status, String changedByRole, Instant changedAt, String reason) {}

    public record BookingStatusInput(
            @NotNull BookingStatus status,
            @NotBlank @Size(max = 500) String reason) {}

    public record CreateReview(
            @NotBlank String bookingId,
            @jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(5) int rating,
            @Size(max = 2000) String comment) {}

    public record CreateComplaint(
            @NotBlank @Pattern(regexp = "BOOKING|REVIEW|PROVIDER|ACCOUNT") String targetType,
            @NotBlank String targetId,
            @NotBlank @Size(max = 2000) String reason,
            @Size(max = 5) List<@NotBlank @Size(max = 2048) String> evidenceUrls) {}

    public record ComplaintDecision(
            @NotBlank @Pattern(regexp = "INVESTIGATING|RESOLVED|DISMISSED") String status,
            @NotBlank @Size(max = 2000) String notes,
            @Size(max = 2000) String outcome) {}
}
