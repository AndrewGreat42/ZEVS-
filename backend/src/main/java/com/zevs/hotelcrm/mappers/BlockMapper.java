package com.zevs.hotelcrm.mappers;

import com.zevs.hotelcrm.dto.booking.BlockDto;
import com.zevs.hotelcrm.model.RoomBlock;

public final class BlockMapper {
    private BlockMapper() {}

    public static BlockDto from(RoomBlock b) {
        return new BlockDto(b.id(), b.room().getId(), b.checkIn(), b.checkOut(), b.reason(), b.creator().getUsername());
    }
}
