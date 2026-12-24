package com.zevs.hotelcrm.service;

import com.zevs.hotelcrm.enums.BookingStatus;
import com.zevs.hotelcrm.enums.Role;
import com.zevs.hotelcrm.exception.Errors;

import java.time.LocalDate;

final class BookingRules {
    private BookingRules() {
    }

    static BookingStatus transition(BookingStatus current, String action, Role role, LocalDate start, LocalDate end, LocalDate today) {
        if (role == Role.CUSTOMER && !"cancel".equals(action)) throw Errors.forbidden("Staff role required");
        return switch (action) {
            case "confirm" -> {
                if (current != BookingStatus.PENDING) throw invalid();
                yield BookingStatus.CONFIRMED;
            }
            case "cancel" -> {
                if (current != BookingStatus.PENDING && current != BookingStatus.CONFIRMED) throw invalid();
                yield BookingStatus.CANCELLED;
            }
            case "check-in" -> {
                if (current != BookingStatus.CONFIRMED) throw invalid();
                if (today.isBefore(start) || !today.isBefore(end))
                    throw Errors.conflict("Check-in is allowed only within booking dates");
                yield BookingStatus.CHECKED_IN;
            }
            case "check-out" -> {
                if (current != BookingStatus.CHECKED_IN) throw invalid();
                yield BookingStatus.CHECKED_OUT;
            }
            default -> throw Errors.notFound("Booking action not found");
        };
    }

    static void ensureReschedulable(BookingStatus status) {
        if (status != BookingStatus.PENDING && status != BookingStatus.CONFIRMED) throw invalid();
    }

    private static RuntimeException invalid() {
        return Errors.conflict("Booking status does not allow this action");
    }
}
