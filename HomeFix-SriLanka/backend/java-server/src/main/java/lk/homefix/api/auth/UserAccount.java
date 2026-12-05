package lk.homefix.api.auth;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("users")
public class UserAccount {
    @Id
    private String id;

    @Indexed(unique = true)
    private String email;

    private String passwordHash;
    private UserRole role;
    private boolean active;
    private String displayName;
    private String phoneNumber;
    private Instant createdAt;

    public UserAccount() {}

    public UserAccount(String email, String passwordHash, UserRole role) {
        this(email, passwordHash, role, null, null);
    }

    public UserAccount(String email, String passwordHash, UserRole role, String displayName, String phoneNumber) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
        this.active = true;
        this.displayName = displayName;
        this.phoneNumber = phoneNumber;
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public UserRole getRole() { return role; }
    public boolean isActive() { return active; }
    public String getDisplayName() { return displayName; }
    public String getPhoneNumber() { return phoneNumber; }
    public Instant getCreatedAt() { return createdAt; }

    public void updateProfile(String displayName, String phoneNumber) {
        if (displayName != null) {
            this.displayName = displayName.isBlank() ? null : displayName.trim();
        }
        if (phoneNumber != null) {
            this.phoneNumber = phoneNumber.isBlank() ? null : phoneNumber.trim();
        }
    }

    public void setActive(boolean active) { this.active = active; }
    public void setRole(UserRole role) { this.role = role; }
}
