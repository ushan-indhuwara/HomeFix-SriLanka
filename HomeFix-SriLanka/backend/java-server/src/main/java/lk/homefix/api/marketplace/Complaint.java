package lk.homefix.api.marketplace;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("complaints")
public class Complaint {
    @Id
    private String id;
    @Indexed
    private String reporterId;
    private String targetType;
    private String targetId;
    private String reason;
    private List<String> evidenceUrls = List.of();
    @Indexed
    private String status = "OPEN";
    private String outcome;
    private List<InvestigationEntry> history = new ArrayList<>();
    private Instant createdAt = Instant.now();
    private Instant updatedAt = createdAt;

    public Complaint() {}

    public Complaint(String reporterId, String targetType, String targetId, String reason, List<String> evidenceUrls) {
        this.reporterId = reporterId;
        this.targetType = targetType;
        this.targetId = targetId;
        this.reason = reason;
        this.evidenceUrls = evidenceUrls == null ? List.of() : List.copyOf(evidenceUrls);
        this.history.add(new InvestigationEntry("OPEN", reporterId, reason, this.createdAt));
    }

    public String getId() { return id; }
    public String getReporterId() { return reporterId; }
    public String getTargetType() { return targetType; }
    public String getTargetId() { return targetId; }
    public String getReason() { return reason; }
    public List<String> getEvidenceUrls() { return evidenceUrls; }
    public String getStatus() { return status; }
    public String getOutcome() { return outcome; }
    public List<InvestigationEntry> getHistory() { return history; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void investigate(String status, String notes, String outcome, String adminId) {
        this.status = status;
        this.outcome = outcome;
        this.updatedAt = Instant.now();
        this.history.add(new InvestigationEntry(status, adminId, notes, this.updatedAt));
    }

    public record InvestigationEntry(String status, String changedBy, String notes, Instant changedAt) {}
}
