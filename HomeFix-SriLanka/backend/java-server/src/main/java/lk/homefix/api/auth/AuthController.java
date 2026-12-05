package lk.homefix.api.auth;

import jakarta.validation.Valid;
import lk.homefix.api.common.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<AuthModels.AuthData> register(
            @Valid @RequestBody AuthModels.RegisterRequest request) {
        return ApiResponse.success("Account created", authService.register(request));
    }

    @PostMapping("/login")
    public ApiResponse<AuthModels.AuthData> login(
            @Valid @RequestBody AuthModels.LoginRequest request) {
        return ApiResponse.success("Signed in", authService.login(request));
    }

    @GetMapping("/me")
    public ApiResponse<AuthModels.UserView> me(@AuthenticationPrincipal Jwt jwt) {
        return ApiResponse.success("Current account", authService.currentUser(jwt.getSubject()));
    }

    @PutMapping("/me")
    public ApiResponse<AuthModels.UserView> updateProfile(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody AuthModels.ProfileRequest request) {
        return ApiResponse.success("Profile updated", authService.updateProfile(jwt.getSubject(), request));
    }
}
