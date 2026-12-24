package com.zevs.hotelcrm.model;

import com.zevs.hotelcrm.exception.Errors;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public record DateRange(LocalDate checkIn, LocalDate checkOut) {
    public DateRange {
        if (checkIn == null || checkOut == null || !checkOut.isAfter(checkIn))
            throw Errors.badRequest("checkOut must be after checkIn");
    }

    public long nights() {
        return ChronoUnit.DAYS.between(checkIn, checkOut);
    }
}
