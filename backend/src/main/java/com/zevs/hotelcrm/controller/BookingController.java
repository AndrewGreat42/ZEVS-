package com.zevs.hotelcrm.controller;

import com.zevs.hotelcrm.dto.booking.BookingDto;
import com.zevs.hotelcrm.enums.BookingStatus;
import com.zevs.hotelcrm.model.Actor;
import com.zevs.hotelcrm.service.BookingService;

import jakarta.validation.Valid;

import java.time.LocalDate;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/bookings")
public class BookingController {
    private final BookingService service;

    public BookingController(BookingService service) {
        this.service = service;
    }

    @GetMapping
    public List<BookingDto> list(Authentication auth, @RequestParam(required = false) BookingStatus status,
                                 @RequestParam(required = false) LocalDate checkIn, @RequestParam(required = false) LocalDate checkOut) {
        return service.list(Actor.from(auth), status, checkIn, checkOut);
    }

    @GetMapping("/{id}")
    public BookingDto get(Authentication auth, @PathVariable long id) {
        return service.get(Actor.from(auth), id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BookingDto create(Authentication auth, @Valid @RequestBody BookingDto.Input input) {
        return service.create(Actor.from(auth), input);
    }

    @PutMapping("/{id}")
    public BookingDto update(Authentication auth, @PathVariable long id, @Valid @RequestBody BookingDto.Reschedule input) {
        return service.reschedule(Actor.from(auth), id, input);
    }

    @PostMapping("/{id}/{action:confirm|cancel|check-in|check-out}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void advance(Authentication auth, @PathVariable long id, @PathVariable String action) {
        service.advance(Actor.from(auth), id, action);
    }
}
