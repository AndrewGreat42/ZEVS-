package com.zevs.hotelcrm.dto.guest;

import jakarta.validation.constraints.*;

public record GuestDto(Long id, String fullName, String phone, String email) {
    public record Input(@NotBlank @Size(max = 160) String fullName,
                        @NotBlank @Size(max = 40) String phone, @Email @Size(max = 160) String email) {
    }
}
