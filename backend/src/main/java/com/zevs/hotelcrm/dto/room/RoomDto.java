package com.zevs.hotelcrm.dto.room;

import java.math.BigDecimal;

import jakarta.validation.constraints.*;

public record RoomDto(Long id, String number, String category, int capacity, BigDecimal pricePerNight, boolean active) {

    public record Input(@NotBlank @Size(max = 16) String number, @NotBlank @Size(max = 40) String category,
                        @Min(1) @Max(3) int capacity,
                        @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal pricePerNight,
                        Boolean active) {
    }
}
