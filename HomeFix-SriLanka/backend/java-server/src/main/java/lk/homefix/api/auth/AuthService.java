package lk.homefix.api.auth;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

import lk.homefix.api.common.ApiException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.stereotype.Service;

@Service
public class AuthService {
    private final UserAccountRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;
    private final long ttlSeconds;

    public AuthService(
            UserAccountRepository users,
            PasswordEncoder passwordEncoder,
            JwtEncoder jwtEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtEncoder = jwtEncoder;
        this.ttlSeconds = Long.parseLong(
                System.getenv().getOrDefault("HOMEFIX_JWT_TTL_SECONDS", "7200"));
        if (ttlSeconds < 60) {
            throw new IllegalStateException("HOMEFIX_JWT_TTL_SECONDS must be at least 60 seconds");
        }
    }

    public AuthModels.AuthData register(AuthModels.RegisterRequest request) {
        UserRole role = request.role() == null ? UserRole.CUSTOMER : request.role();
        if (role == UserRole.ADMIN) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Admin accounts cannot be created through public registration");
        }

        String email = normalize(request.email());
        if (users.existsByEmail(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with that email already exists");
        }

        UserAccount user;
        try {
            user = users.save(new UserAccount(
                    email, passwordEncoder.encode(request.password()), role,
                    clean(request.displayName()), clean(request.phoneNumber())));
        } catch (DuplicateKeyException error) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with that email already exists");
        }
        return issueToken(user);
    }

    public AuthModels.AuthData login(AuthModels.LoginRequest request) {
        String email = normalize(request.email());
        UserAccount user = users.findByEmail(email)
                .filter(UserAccount::isActive)
                .filter(candidate -> passwordEncoder.matches(request.password(), candidate.getPasswordHash()))
                .orElseThrow(() -> new ApiException(
                        HttpStatus.UNAUTHORIZED, "Email or password is incorrect"));
        return issueToken(user);
    }

    public AuthModels.UserView currentUser(String userId) {
        UserAccount user = users.findById(userId)
                .filter(UserAccount::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Account is unavailable"));
        return view(user);
    }

    private AuthModels.AuthData issueToken(UserAccount user) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("homefix-api")
                .issuedAt(now)
                .expiresAt(now.plus(Duration.ofSeconds(ttlSeconds)))
                .subject(user.getId())
                .claim("roles", List.of(user.getRole().name()))
                .build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        return new AuthModels.AuthData(token, "Bearer", ttlSeconds, view(user));
    }

    private AuthModels.UserView view(UserAccount user) {
        return new AuthModels.UserView(
                user.getId(), user.getEmail(), user.getRole(),
                user.getDisplayName(), user.getPhoneNumber(), user.getCreatedAt());
    }

    public AuthModels.UserView updateProfile(String userId, AuthModels.ProfileRequest request) {
        UserAccount user = users.findById(userId)
                .filter(UserAccount::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Account is unavailable"));
        user.updateProfile(request.displayName(), request.phoneNumber());
        return view(users.save(user));
    }

    private String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
