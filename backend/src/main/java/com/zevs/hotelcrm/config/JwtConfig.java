package com.zevs.hotelcrm.config;

import java.time.Duration;
import java.util.Base64;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import com.zevs.hotelcrm.service.AccountService;
import com.zevs.hotelcrm.service.TokenService;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

@Configuration
class JwtConfig {
    @Bean
    SecretKey jwtKey(@Value("${zevs.jwt.secret:}") String secret) {
        byte[] key;
        try {
            key = Base64.getDecoder().decode(secret);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Set ZEVS_JWT_SECRET to a Base64-encoded random key");
        }
        if (key.length < 32) {
            throw new IllegalArgumentException("Set ZEVS_JWT_SECRET to at least 32 random bytes encoded in Base64");
        }
        return new SecretKeySpec(key, "HmacSHA256");
    }

    @Bean
    JwtEncoder jwtEncoder(SecretKey jwtKey) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(jwtKey));
    }

    @Bean
    JwtDecoder jwtDecoder(SecretKey jwtKey, AccountService accounts) {
        var decoder = NimbusJwtDecoder.withSecretKey(jwtKey).macAlgorithm(MacAlgorithm.HS256).build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                new JwtIssuerValidator(TokenService.ISSUER), new JwtTimestampValidator(Duration.ZERO),
                jwt -> validateAccount(jwt, accounts)));
        return decoder;
    }

    private OAuth2TokenValidatorResult validateAccount(Jwt jwt, AccountService accounts) {
        if (jwt.getSubject() != null && jwt.getExpiresAt() != null) {
            try {
                var account = accounts.loadUserByUsername(jwt.getSubject());
                String authority = "ROLE_" + jwt.getClaimAsString("role");
                if (account.isEnabled() && account.getAuthorities().stream()
                        .anyMatch(role -> role.getAuthority().equals(authority))) {
                    return OAuth2TokenValidatorResult.success();
                }
            } catch (UsernameNotFoundException ignored) {
                // Удалённый аккаунт больше не может использовать выданный JWT.
            }
        }
        return OAuth2TokenValidatorResult.failure(new OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN));
    }
}
