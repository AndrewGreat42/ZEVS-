package com.zevs.hotelcrm.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record AvailabilityRequest(
        @NotNull LocalDate checkIn,
        @NotNull LocalDate checkOut
) {}