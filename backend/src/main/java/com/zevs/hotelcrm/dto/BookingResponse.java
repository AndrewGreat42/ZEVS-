package com.zevs.hotelcrm.dto;

import com.zevs.hotelcrm.domain.Booking;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

public record BookingResponse(
        Long id,
        Long roomId,
        String roomNumber,
        Long guestId,
        String guestFullName,
        LocalDate checkIn,
        LocalDate checkOut,
        String status,
        BigDecimal nightlyRate,
        BigDecimal totalAmount,
        OffsetDateTime createdAt
) {
    public static BookingResponse from(Booking booking) {
        return new BookingResponse(
                booking.getId(),
                booking.getRoom().getId(),
                booking.getRoom().getNumber(),
                booking.getGuest().getId(),
                booking.getGuest().getFullName(),
                booking.getCheckIn(),
                booking.getCheckOut(),
                booking.getStatus().name(),
                booking.getNightlyRate(),
                booking.getTotalAmount(),
                booking.getCreatedAt()
        );
    }
}