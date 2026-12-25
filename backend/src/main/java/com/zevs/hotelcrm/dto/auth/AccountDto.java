package com.zevs.hotelcrm.dto.auth;

import com.zevs.hotelcrm.enums.Role;

import jakarta.validation.constraints.*;

import java.util.List;

public final class AccountDto {
    private AccountDto() {
    }

    public record Login(@NotBlank @Size(max = 160) String username, @NotBlank @Size(max = 72) String password) {
    }

    public record AccessToken(String accessToken) {
    }

    public record Register(@NotBlank @Email @Size(max = 160) String email,
                           @NotBlank @Size(max = 160) String fullName,
                           @NotBlank @Size(min = 8, max = 72) String password, @Pattern(regexp = "([+]7[0-9]{10})?", message = "Ожидается +7 и 10 цифр") String phone) {
    }

    public record Profile(@NotNull @Size(max = 100) String displayName,
                          @NotNull @Email @Size(max = 160) String email, @NotNull @Pattern(regexp = "([+]7[0-9]{10})?", message = "Ожидается +7 и 10 цифр") String phone,
                          @NotNull @Size(max = 200000) String avatar) {
    }

    public record Authority(String authority) {
    }

    public record Me(String username, String displayName, String email, String phone, String avatar,
                     List<Authority> roles) {
    }

    public record EmployeeInput(@NotBlank @Pattern(regexp = "[a-zA-Z0-9._-]{3,80}") String username,
                                @NotBlank @Size(min = 12, max = 72) String password, @NotNull Role role,
                                @NotBlank @Size(max = 100) String displayName, @Email @Size(max = 160) String email) {
    }

    public record EmployeeView(Long id, String username, String displayName, String email, String avatar, Role role, boolean active) {
    }
}
