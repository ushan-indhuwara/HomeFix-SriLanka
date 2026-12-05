package lk.homefix.api.auth;

import java.util.Locale;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class AdminBootstrap implements ApplicationRunner {
    private final UserAccountRepository users;
    private final PasswordEncoder passwordEncoder;

    public AdminBootstrap(UserAccountRepository users, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        String email = System.getenv("HOMEFIX_ADMIN_EMAIL");
        String password = System.getenv("HOMEFIX_ADMIN_PASSWORD");
        if ((email == null || email.isBlank()) && (password == null || password.isBlank())) {
            return;
        }
        if (email == null || email.isBlank() || password == null || password.length() < 12) {
            throw new IllegalStateException(
                    "Set both HOMEFIX_ADMIN_EMAIL and HOMEFIX_ADMIN_PASSWORD (at least 12 characters) to bootstrap an admin");
        }
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        if (!users.existsByEmail(normalizedEmail)) {
            users.save(new UserAccount(normalizedEmail, passwordEncoder.encode(password), UserRole.ADMIN));
        }
    }
}
