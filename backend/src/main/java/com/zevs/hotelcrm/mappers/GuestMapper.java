package com.zevs.hotelcrm.mappers;

import com.zevs.hotelcrm.dto.guest.GuestDto;
import com.zevs.hotelcrm.model.Guest;

public final class GuestMapper {
    private GuestMapper() {}

    public static GuestDto from(Guest g){return new GuestDto(g.getId(),g.getFullName(),g.getPhone(),g.getEmail());}
}
