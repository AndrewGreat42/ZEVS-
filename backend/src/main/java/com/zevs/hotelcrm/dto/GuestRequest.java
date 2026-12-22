package com.zevs.hotelcrm.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record GuestRequest(
        @NotBlank String fullName,
        @NotBlank String phone,
        @Email String email
) {}