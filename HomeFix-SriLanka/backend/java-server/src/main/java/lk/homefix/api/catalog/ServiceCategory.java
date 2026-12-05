package lk.homefix.api.catalog;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("service_categories")
public class ServiceCategory {
    @Id
    private String id;
    @Indexed(unique = true)
    private String slug;
    private String name;
    private String description;
    private boolean active;
    private int sortOrder;
    private Instant createdAt;

    public ServiceCategory() {}

    public ServiceCategory(String slug, String name, String description, int sortOrder) {
        this.slug = slug;
        this.name = name;
        this.description = description;
        this.sortOrder = sortOrder;
        this.active = true;
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public String getSlug() { return slug; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public boolean isActive() { return active; }
    public int getSortOrder() { return sortOrder; }
    public Instant getCreatedAt() { return createdAt; }
    public void setActive(boolean active) { this.active = active; }
    public void update(String slug, String name, String description, Integer sortOrder) {
        if (slug != null) {
            this.slug = slug;
        }
        if (name != null) {
            this.name = name;
        }
        if (description != null) {
            this.description = description;
        }
        if (sortOrder != null) {
            this.sortOrder = sortOrder;
        }
    }
}
