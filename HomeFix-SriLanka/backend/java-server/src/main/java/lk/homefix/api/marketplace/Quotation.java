package lk.homefix.api.marketplace;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("quotations")
@CompoundIndex(name = "request_provider_unique", def = "{'requestId': 1, 'providerId': 1}", unique = true)
public class Quotation {
    @Id
    private String id;
    private String requestId;
    private String providerId;
    private BigDecimal priceLkr;
    private String workScope;
    private LocalDateTime proposedDateTime;
    private String notes;
    private Instant expiresAt;
    private QuotationStatus status = QuotationStatus.ACTIVE;
    private List<Revision> revisions = new ArrayList<>();
    private Instant createdAt = Instant.now();
    private Instant updatedAt = createdAt;

    public Quotation() {}

    public Quotation(
            String requestId, String providerId, BigDecimal priceLkr, String workScope,
            LocalDateTime proposedDateTime, String notes, Instant expiresAt, String actorId) {
        this.requestId = requestId;
        this.providerId = providerId;
        revise(priceLkr, workScope, proposedDateTime, notes, expiresAt, actorId);
    }

    public String getId() { return id; }
    public String getRequestId() { return requestId; }
    public String getProviderId() { return providerId; }
    public BigDecimal getPriceLkr() { return priceLkr; }
    public String getWorkScope() { return workScope; }
    public LocalDateTime getProposedDateTime() { return proposedDateTime; }
    public String getNotes() { return notes; }
    public Instant getExpiresAt() { return expiresAt; }
    public QuotationStatus getStatus() { return status; }
    public List<Revision> getRevisions() { return revisions; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void revise(
            BigDecimal priceLkr, String workScope, LocalDateTime proposedDateTime,
            String notes, Instant expiresAt, String actorId) {
        this.priceLkr = priceLkr;
        this.workScope = workScope;
        this.proposedDateTime = proposedDateTime;
        this.notes = notes;
        this.expiresAt = expiresAt;
        this.updatedAt = Instant.now();
        if (this.revisions == null) {
            this.revisions = new ArrayList<>();
        }
        this.revisions.add(new Revision(
                priceLkr, workScope, proposedDateTime, notes, expiresAt, actorId, this.updatedAt));
    }

    public void setStatus(QuotationStatus status) {
        this.status = status;
        this.updatedAt = Instant.now();
    }

    public record Revision(
            BigDecimal priceLkr, String workScope, LocalDateTime proposedDateTime,
            String notes, Instant expiresAt, String changedBy, Instant changedAt) {}
}
