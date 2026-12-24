package com.zevs.hotelcrm.dto.dashboard;

public record DashboardDto(long activeRooms, long occupiedRooms, long arrivals, long departures,
                           long blockedRooms) {
}
