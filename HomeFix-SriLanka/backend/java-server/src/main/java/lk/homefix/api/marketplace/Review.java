package lk.homefix.api.marketplace;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("reviews")
public class Review {
    @Id
    private String id;
    @Indexed(unique = true)
    private String bookingId;
    @Indexed
    private String providerId;
    private String customerId;
    private int rating;
    private String comment;
    private boolean visible = true;
    private String moderationReason;
    private String moderatedBy;
    private Instant moderatedAt;
    private Instant createdAt = Instant.now();

    public Review() {}

    public Review(String bookingId, String providerId, String customerId, int rating, String comment) {
        this.bookingId = bookingId;
        this.providerId = providerId;
        this.customerId = customerId;
        this.rating = rating;
        this.comment = comment;
    }

    public String getId() { return id; }
    public String getBookingId() { return bookingId; }
    public String getProviderId() { return providerId; }
    public String getCustomerId() { return customerId; }
    public int getRating() { return rating; }
    public String getComment() { return comment; }
    public boolean isVisible() { return visible; }
    public String getModerationReason() { return moderationReason; }
    public String getModeratedBy() { return moderatedBy; }
    public Instant getModeratedAt() { return moderatedAt; }
    public Instant getCreatedAt() { return createdAt; }

    public void moderate(boolean visible, String reason, String adminId) {
        this.visible = visible;
        this.moderationReason = reason;
        this.moderatedBy = adminId;
        this.moderatedAt = Instant.now();
    }
}
