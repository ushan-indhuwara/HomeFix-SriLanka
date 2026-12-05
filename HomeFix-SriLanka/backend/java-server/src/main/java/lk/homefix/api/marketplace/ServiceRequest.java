package lk.homefix.api.marketplace;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("service_requests")
public class ServiceRequest {
    @Id
    private String id;
    @Indexed
    private String customerId;
    @Indexed
    private String categoryId;
    private String description;
    private String area;
    private String address;
    private ContactPreference contactPreference;
    private LocalDateTime preferredDateTime;
    private List<String> photoUrls = List.of();
    @Indexed
    private RequestStatus status = RequestStatus.OPEN;
    private String acceptedQuotationId;
    private BookingRecord booking;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = createdAt;

    public ServiceRequest() {}

    public ServiceRequest(
            String customerId, String categoryId, String description, String area,
            String address, ContactPreference contactPreference,
            LocalDateTime preferredDateTime, List<String> photoUrls) {
        this.customerId = customerId;
        this.categoryId = categoryId;
        this.description = description;
        this.area = area;
        this.address = address;
        this.contactPreference = contactPreference;
        this.preferredDateTime = preferredDateTime;
        this.photoUrls = photoUrls == null ? List.of() : List.copyOf(photoUrls);
    }

    public String getId() { return id; }
    public String getCustomerId() { return customerId; }
    public String getCategoryId() { return categoryId; }
    public String getDescription() { return description; }
    public String getArea() { return area; }
    public String getAddress() { return address; }
    public ContactPreference getContactPreference() { return contactPreference; }
    public LocalDateTime getPreferredDateTime() { return preferredDateTime; }
    public List<String> getPhotoUrls() { return photoUrls; }
    public RequestStatus getStatus() { return status; }
    public String getAcceptedQuotationId() { return acceptedQuotationId; }
    public BookingRecord getBooking() { return booking; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void setStatus(RequestStatus status) {
        this.status = status;
        this.updatedAt = Instant.now();
    }

    public static class BookingRecord {
        private String id;
        private String quotationId;
        private String customerId;
        private String providerId;
        private BookingStatus status;
        private List<BookingTransition> history = new ArrayList<>();
        private Instant createdAt;
        private Instant completedAt;

        public BookingRecord() {}

        public BookingRecord(String id, String quotationId, String customerId, String providerId, String actorId) {
            this.id = id;
            this.quotationId = quotationId;
            this.customerId = customerId;
            this.providerId = providerId;
            this.status = BookingStatus.CONFIRMED;
            this.createdAt = Instant.now();
            this.history.add(new BookingTransition(
                    BookingStatus.CONFIRMED, actorId, this.createdAt, "Quotation accepted"));
        }

        public String getId() { return id; }
        public String getQuotationId() { return quotationId; }
        public String getCustomerId() { return customerId; }
        public String getProviderId() { return providerId; }
        public BookingStatus getStatus() { return status; }
        public List<BookingTransition> getHistory() { return history; }
        public Instant getCreatedAt() { return createdAt; }
        public Instant getCompletedAt() { return completedAt; }

        public void transition(BookingStatus next, String actorId, String reason) {
            this.status = next;
            Instant now = Instant.now();
            if (next == BookingStatus.COMPLETED) {
                this.completedAt = now;
            }
            this.history.add(new BookingTransition(next, actorId, now, reason));
        }
    }

    public record BookingTransition(BookingStatus status, String changedBy, Instant changedAt, String reason) {}
}
