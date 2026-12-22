package com.zevs.hotelcrm.dto;

import com.zevs.hotelcrm.domain.Room;

import java.math.BigDecimal;

public record RoomResponse(
        Long id,
        String number,
        String category,
        Integer capacity,
        BigDecimal pricePerNight,
        boolean active
) {
    public static RoomResponse from(Room room) {
        return new RoomResponse(
                room.getId(),
                room.getNumber(),
                room.getCategory(),
                room.getCapacity(),
                room.getPricePerNight(),
                room.isActive()
        );
    }
}