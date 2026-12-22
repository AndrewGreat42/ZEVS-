package com.zevs.hotelcrm.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record BookingRequest(
        @NotNull Long roomId,
        @NotNull Long guestId,
        @NotNull LocalDate checkIn,
        @NotNull LocalDate checkOut
) {}