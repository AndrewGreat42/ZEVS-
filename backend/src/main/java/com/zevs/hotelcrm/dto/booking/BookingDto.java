package com.zevs.hotelcrm.dto.booking;

import com.zevs.hotelcrm.enums.BookingStatus;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

public record BookingDto(Long id, Long roomId, Long guestId, String number, String fullName,
                         LocalDate checkIn, LocalDate checkOut, BookingStatus status, BigDecimal nightlyRate,
                         BigDecimal totalAmount) {

    public record Input(@Positive long roomId, @Positive Long guestId, @NotNull LocalDate checkIn,
                        @NotNull LocalDate checkOut) {
    }

    public record Reschedule(@Positive long roomId, @NotNull LocalDate checkIn, @NotNull LocalDate checkOut) {
    }
}
