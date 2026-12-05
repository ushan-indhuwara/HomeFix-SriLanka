package lk.homefix.api.config;

import java.util.Base64;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

@Configuration
public class JwtConfiguration {
    @Bean
    SecretKey jwtSecretKey() {
        String encodedSecret = System.getenv("HOMEFIX_JWT_SECRET");
        if (encodedSecret == null || encodedSecret.isBlank()) {
            throw new IllegalStateException("Set HOMEFIX_JWT_SECRET to a Base64-encoded random secret");
        }
        try {
            byte[] bytes = Base64.getDecoder().decode(encodedSecret);
            if (bytes.length < 32) {
                throw new IllegalStateException("HOMEFIX_JWT_SECRET must decode to at least 32 bytes");
            }
            return new SecretKeySpec(bytes, "HmacSHA256");
        } catch (IllegalArgumentException error) {
            throw new IllegalStateException(
                    "HOMEFIX_JWT_SECRET must be a Base64-encoded 32-byte secret", error);
        }
    }

    @Bean
    JwtDecoder jwtDecoder(SecretKey jwtSecretKey) {
        return NimbusJwtDecoder.withSecretKey(jwtSecretKey)
                .macAlgorithm(MacAlgorithm.HS256)
                .build();
    }

    @Bean
    JwtEncoder jwtEncoder(SecretKey jwtSecretKey) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(jwtSecretKey));
    }
}
