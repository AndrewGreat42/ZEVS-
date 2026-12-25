package com.zevs.hotelcrm.dto.guest;

import jakarta.validation.constraints.*;

public record GuestDto(Long id, String fullName, String phone, String email) {
    public record Input(@NotBlank @Size(max = 160) String fullName,
                        @NotBlank @Pattern(regexp = "[+]7[0-9]{10}", message = "Ожидается +7 и 10 цифр") String phone, @Email @Size(max = 160) String email) {
    }
}
