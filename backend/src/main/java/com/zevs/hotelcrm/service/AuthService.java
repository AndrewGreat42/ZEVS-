package com.zevs.hotelcrm.service;

import java.nio.charset.StandardCharsets;

import com.zevs.hotelcrm.dto.auth.AccountDto;
import com.zevs.hotelcrm.service.RefreshSessionService.IssuedRefreshToken;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private final AuthenticationManager authenticationManager;
    private final AccountService accounts;
    private final TokenService tokens;
    private final RefreshSessionService refreshSessions;

    public AuthService(AuthenticationManager authenticationManager, AccountService accounts,
                       TokenService tokens, RefreshSessionService refreshSessions) {
        this.authenticationManager = authenticationManager;
        this.accounts = accounts;
        this.tokens = tokens;
        this.refreshSessions = refreshSessions;
    }

    @Transactional
    public Session login(AccountDto.Login input, String previousRefreshToken) {
        if (input.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BadCredentialsException("Invalid credentials");
        }
        var authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(input.username().trim(), input.password()));
        var refresh = refreshSessions.create(authentication.getName());
        refreshSessions.revoke(previousRefreshToken);
        return new Session(tokens.createAccessToken(authentication.getName(), authentication.getAuthorities()), refresh);
    }

    @Transactional
    public Session refresh(String token) {
        var refresh = refreshSessions.rotate(token).orElseThrow(AuthService::invalidRefreshToken);
        try {
            var account = accounts.loadUserByUsername(refresh.username());
            if (!account.isEnabled()) {
                throw invalidRefreshToken();
            }
            return new Session(tokens.createAccessToken(account.getUsername(), account.getAuthorities()), refresh);
        } catch (UsernameNotFoundException ex) {
            throw invalidRefreshToken();
        }
    }

    public void logout(String token) {
        refreshSessions.revoke(token);
    }

    private static BadCredentialsException invalidRefreshToken() {
        return new BadCredentialsException("Invalid refresh token");
    }

    public record Session(String accessToken, IssuedRefreshToken refreshToken) {}
}
