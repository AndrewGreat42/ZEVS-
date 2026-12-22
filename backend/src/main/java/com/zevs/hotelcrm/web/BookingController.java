package com.zevs.hotelcrm.web;

import com.zevs.hotelcrm.domain.BookingStatus;
import com.zevs.hotelcrm.dto.BookingRequest;
import com.zevs.hotelcrm.dto.BookingResponse;
import com.zevs.hotelcrm.dto.RoomResponse;
import com.zevs.hotelcrm.dto.SummaryResponse;
import com.zevs.hotelcrm.service.BookingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @GetMapping
    public List<BookingResponse> list(@RequestParam(required = false) BookingStatus status) {
        return bookingService.findAll(status).stream().map(BookingResponse::from).toList();
    }

    @GetMapping("/{id}")
    public BookingResponse get(@PathVariable Long id) {
        return BookingResponse.from(bookingService.findById(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse create(@Valid @RequestBody BookingRequest request, Authentication auth) {
        return BookingResponse.from(bookingService.create(request, auth != null ? auth.getName() : null));
    }

    @PostMapping("/{id}/confirm")
    public BookingResponse confirm(@PathVariable Long id) {
        return BookingResponse.from(bookingService.confirm(id));
    }

    @PostMapping("/{id}/cancel")
    public BookingResponse cancel(@PathVariable Long id) {
        return BookingResponse.from(bookingService.cancel(id));
    }

    @PostMapping("/{id}/check-in")
    public BookingResponse checkIn(@PathVariable Long id) {
        return BookingResponse.from(bookingService.checkIn(id));
    }

    @PostMapping("/{id}/check-out")
    public BookingResponse checkOut(@PathVariable Long id) {
        return BookingResponse.from(bookingService.checkOut(id));
    }

    @GetMapping("/availability")
    public List<RoomResponse> availability(@RequestParam LocalDate checkIn,
                                           @RequestParam LocalDate checkOut) {
        return bookingService.findAvailableRooms(checkIn, checkOut).stream().map(RoomResponse::from).toList();
    }

    @GetMapping("/summary")
    public SummaryResponse summary() {
        return bookingService.summary();
    }
}