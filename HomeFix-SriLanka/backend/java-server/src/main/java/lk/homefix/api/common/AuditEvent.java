package lk.homefix.api.common;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("audit_events")
public class AuditEvent {
    @Id
    private String id;
    @Indexed
    private String actorId;
    @Indexed
    private String action;
    private String targetType;
    private String targetId;
    private String reason;
    @Indexed
    private Instant occurredAt = Instant.now();

    public AuditEvent() {}

    public AuditEvent(String actorId, String action, String targetType, String targetId, String reason) {
        this.actorId = actorId;
        this.action = action;
        this.targetType = targetType;
        this.targetId = targetId;
        this.reason = reason;
    }

    public String getId() { return id; }
    public String getActorId() { return actorId; }
    public String getAction() { return action; }
    public String getTargetType() { return targetType; }
    public String getTargetId() { return targetId; }
    public String getReason() { return reason; }
    public Instant getOccurredAt() { return occurredAt; }
}
