package com.zevs.hotelcrm.dto;

import com.zevs.hotelcrm.domain.Guest;

public record GuestResponse(
        Long id,
        String fullName,
        String phone,
        String email
) {
    public static GuestResponse from(Guest guest) {
        return new GuestResponse(
                guest.getId(),
                guest.getFullName(),
                guest.getPhone(),
                guest.getEmail()
        );
    }
}
