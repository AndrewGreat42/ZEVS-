package com.zevs.hotelcrm.mappers;

import com.zevs.hotelcrm.dto.booking.BookingDto;
import com.zevs.hotelcrm.model.Booking;

public final class BookingMapper {
    private BookingMapper() {}

    public static BookingDto from(Booking b) {
        return new BookingDto(b.id(), b.room().getId(), b.guest().getId(),
                b.room().getNumber(), b.guest().getFullName(), b.checkIn(), b.checkOut(), b.status(), b.nightlyRate(), b.totalAmount());
    }
}
