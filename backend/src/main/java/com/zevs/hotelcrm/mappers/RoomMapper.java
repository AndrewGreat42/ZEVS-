package com.zevs.hotelcrm.mappers;

import com.zevs.hotelcrm.dto.room.RoomDto;
import com.zevs.hotelcrm.model.Room;

public final class RoomMapper {
    private RoomMapper() {}

    public static RoomDto from(Room r) {
        return new RoomDto(r.getId(), r.getNumber(), r.getCategory(), r.getCapacity(), r.getPricePerNight(), r.isActive());
    }
}
