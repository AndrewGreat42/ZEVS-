package com.zevs.hotelcrm.storage.auth;

import java.time.OffsetDateTime;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class RefreshSessionStorage {
    private final JdbcTemplate jdbc;

    public RefreshSessionStorage(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void create(String username, String tokenHash, OffsetDateTime expiresAt) {
        jdbc.update("DELETE FROM refresh_sessions WHERE expires_at <= CURRENT_TIMESTAMP");
        jdbc.update("INSERT INTO refresh_sessions (username, token_hash, expires_at) VALUES (?, ?, ?)",
                username, tokenHash, expiresAt);
    }

    public Optional<Session> rotate(String previousHash, String newHash) {
        return jdbc.query("""
                UPDATE refresh_sessions SET token_hash = ?
                WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP
                RETURNING username, expires_at
                """, (rs, rowNum) -> new Session(rs.getString("username"),
                rs.getObject("expires_at", OffsetDateTime.class)), newHash, previousHash)
                .stream().findFirst();
    }

    public void revoke(String tokenHash) {
        jdbc.update("""
                UPDATE refresh_sessions SET revoked_at = CURRENT_TIMESTAMP
                WHERE token_hash = ? AND revoked_at IS NULL
                """, tokenHash);
    }

    public record Session(String username, OffsetDateTime expiresAt) {}
}
