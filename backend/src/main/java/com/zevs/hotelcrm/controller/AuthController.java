package com.zevs.hotelcrm.controller;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

import com.zevs.hotelcrm.dto.auth.AccountDto;
import com.zevs.hotelcrm.model.Actor;
import com.zevs.hotelcrm.service.AccountService;
import com.zevs.hotelcrm.service.AuthService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private static final String REFRESH_COOKIE = "zevs_refresh";

    private final AccountService service;
    private final AuthService auth;
    private final boolean secureCookies;

    public AuthController(AccountService service, AuthService auth,
                          @Value("${zevs.auth.secure-cookies:false}") boolean secureCookies) {
        this.service = service;
        this.auth = auth;
        this.secureCookies = secureCookies;
    }

    @GetMapping("/csrf")
    public CsrfToken csrf(CsrfToken token) {
        return token;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AccountDto.Me register(@Valid @RequestBody AccountDto.Register input) {
        return service.register(input);
    }

    @PostMapping("/login")
    public ResponseEntity<AccountDto.AccessToken> login(
            @Valid @RequestBody AccountDto.Login input,
            @CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken, HttpServletRequest request) {
        return sessionResponse(auth.login(input, refreshToken), request);
    }

    @PostMapping("/refresh")
    public ResponseEntity<AccountDto.AccessToken> refresh(
            @CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken, HttpServletRequest request) {
        return sessionResponse(auth.refresh(refreshToken), request);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken, HttpServletRequest request) {
        auth.logout(refreshToken);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, refreshCookie("", 0, request))
                .build();
    }

    @ExceptionHandler(AuthenticationException.class)
    @ResponseStatus(HttpStatus.UNAUTHORIZED)
    public void authenticationFailed() {
    }

    @GetMapping("/me")
    public AccountDto.Me me(Authentication auth) {
        return service.me(Actor.from(auth));
    }

    @PutMapping("/me")
    public AccountDto.Me update(Authentication auth, @Valid @RequestBody AccountDto.Profile input) {
        return service.editEmployee(Actor.from(auth), input);
    }

    private ResponseEntity<AccountDto.AccessToken> sessionResponse(AuthService.Session session, HttpServletRequest request) {
        var refresh = session.refreshToken();
        long remainingSeconds = Math.max(0, Duration.between(OffsetDateTime.now(ZoneOffset.UTC), refresh.expiresAt()).getSeconds());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE, refreshCookie(refresh.token(), remainingSeconds, request))
                .body(new AccountDto.AccessToken(session.accessToken()));
    }

    private String refreshCookie(String value, long maxAge, HttpServletRequest request) {
        return ResponseCookie.from(REFRESH_COOKIE, value).path("/api/v1/auth").maxAge(maxAge)
                .httpOnly(true).secure(secureCookies || request.isSecure()).sameSite("Strict").build().toString();
    }
}
