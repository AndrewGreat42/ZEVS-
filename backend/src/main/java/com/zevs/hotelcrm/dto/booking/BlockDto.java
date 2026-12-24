package com.zevs.hotelcrm.dto.booking;

import jakarta.validation.constraints.*;

import java.time.LocalDate;

public record BlockDto(Long id, Long roomId, LocalDate checkIn, LocalDate checkOut, String reason, String createdBy) {

    public record Input(@NotNull LocalDate checkIn, @NotNull LocalDate checkOut,
                        @NotBlank @Size(max = 500) String reason) {
    }
}
