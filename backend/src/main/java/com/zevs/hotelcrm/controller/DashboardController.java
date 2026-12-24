package com.zevs.hotelcrm.controller;

import com.zevs.hotelcrm.dto.dashboard.DashboardDto;
import com.zevs.hotelcrm.service.BookingService;

import java.time.LocalDate;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {
    private final BookingService service;

    public DashboardController(BookingService service) {
        this.service = service;
    }

    @GetMapping
    public DashboardDto dashboard(@RequestParam LocalDate date) {
        return service.dashboard(date);
    }
}
