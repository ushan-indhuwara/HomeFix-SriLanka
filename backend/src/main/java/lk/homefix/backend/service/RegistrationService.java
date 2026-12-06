package lk.homefix.backend.service;

import lk.homefix.backend.dto.RegisterRequest;
import lk.homefix.backend.dto.RegisterResponse;


import lk.homefix.backend.dto.LoginRequest;
import lk.homefix.backend.dto.LoginResponse;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class RegistrationService {

    private final Map<String, StoredUser> users =
            new ConcurrentHashMap<>();

    private final BCryptPasswordEncoder encoder =
            new BCryptPasswordEncoder();

    public RegisterResponse register(RegisterRequest request) {

        String email = request.email()
                .trim()
                .toLowerCase(Locale.ROOT);

        String role = request.role()
                .trim()
                .toUpperCase(Locale.ROOT);

        if (!role.equals("CUSTOMER") &&
            !role.equals("SERVICE_PROVIDER")) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid role"
            );
        }

        if (request.password().getBytes(
                StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Password is too long"
            );
        }

        String id = UUID.randomUUID().toString();

        StoredUser user = new StoredUser(
                id,
                request.firstName().trim(),
                request.lastName().trim(),
                email,
                encoder.encode(request.password()),
                role
        );

        if (users.putIfAbsent(email, user) != null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email already registered"
            );
        }

        return new RegisterResponse(
                id,
                user.firstName(),
                user.lastName(),
                email,
                role
        );
    }

public LoginResponse login(LoginRequest request) {

    String email = request.email()
            .trim()
            .toLowerCase(Locale.ROOT);

    StoredUser user = users.get(email);

    // Check whether the email and password are correct
    if (user == null ||
            !encoder.matches(
                    request.password(),
                    user.passwordHash())) {

        throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid email or password"
        );
    }

    // Return user details without the password
    return new LoginResponse(
            user.id(),
            user.firstName(),
            user.lastName(),
            user.email(),
            user.role()
    );
}






    private record StoredUser(
            String id,
            String firstName,
            String lastName,
            String email,
            String passwordHash,
            String role
    ) {}
}