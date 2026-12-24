package com.zevs.hotelcrm.controller;

import com.zevs.hotelcrm.dto.room.RoomDto;
import com.zevs.hotelcrm.service.BookingService;

import java.time.LocalDate;
import java.util.List;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/rooms/available")
public class AvailabilityController {
    private final BookingService service;

    public AvailabilityController(BookingService service) {
        this.service = service;
    }

    @GetMapping
    public List<RoomDto> available(@RequestParam LocalDate checkIn, @RequestParam LocalDate checkOut,
                                   @RequestParam(required = false) String category, @RequestParam(required = false) Integer capacity) {
        return service.available(checkIn, checkOut, category, capacity);
    }
}
