package com.zevs.hotelcrm.dto;

public record SummaryResponse(
        long pending,
        long confirmed,
        long checkedIn,
        long checkedOut,
        long cancelled,
        long activeRooms,
        long totalRooms
) {}