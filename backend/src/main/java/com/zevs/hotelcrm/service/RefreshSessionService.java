package com.zevs.hotelcrm.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.regex.Pattern;

import com.zevs.hotelcrm.storage.auth.RefreshSessionStorage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class RefreshSessionService {
    private static final Pattern TOKEN_FORMAT = Pattern.compile("[A-Za-z0-9_-]{43}");

    private final SecureRandom random = new SecureRandom();
    private final RefreshSessionStorage storage;
    private final Duration refreshTtl;

    public RefreshSessionService(RefreshSessionStorage storage,
                                 @Value("${zevs.jwt.refresh-ttl:7d}") Duration refreshTtl) {
        this.storage = storage;
        this.refreshTtl = refreshTtl;
    }

    public IssuedRefreshToken create(String username) {
        String token = generateToken();
        var expiresAt = OffsetDateTime.now(ZoneOffset.UTC).plus(refreshTtl);
        storage.create(username, hash(token), expiresAt);
        return new IssuedRefreshToken(username, token, expiresAt);
    }

    public Optional<IssuedRefreshToken> rotate(String previousToken) {
        if (!validFormat(previousToken)) {
            return Optional.empty();
        }
        String token = generateToken();
        return storage.rotate(hash(previousToken), hash(token))
                .map(session -> new IssuedRefreshToken(session.username(), token, session.expiresAt()));
    }

    public void revoke(String token) {
        if (validFormat(token)) {
            storage.revoke(hash(token));
        }
    }

    private String generateToken() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static boolean validFormat(String token) {
        return token != null && TOKEN_FORMAT.matcher(token).matches();
    }

    private static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.US_ASCII));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }

    public record IssuedRefreshToken(String username, String token, OffsetDateTime expiresAt) {}
}
