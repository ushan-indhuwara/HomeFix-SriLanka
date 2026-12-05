package lk.homefix.api.auth;

import java.time.Instant;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;

public final class AuthModels {
    private AuthModels() {}

    public record RegisterRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(min = 12, max = 72) String password,
            @Size(max = 120) String displayName,
            @Pattern(regexp = "^$|^[+0-9 ()-]{7,24}$") String phoneNumber,
            UserRole role) {}

    public record LoginRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 72) String password) {}

    public record ProfileRequest(
            @Size(max = 120) String displayName,
            @Pattern(regexp = "^$|^[+0-9 ()-]{7,24}$") String phoneNumber) {}

    public record UserView(
            String id, String email, UserRole role, String displayName, String phoneNumber, Instant createdAt) {}

    public record AuthData(String accessToken, String tokenType, long expiresInSeconds, UserView user) {}
}
