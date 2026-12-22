package com.zevs.hotelcrm.booking;

import com.zevs.hotelcrm.domain.*;
import com.zevs.hotelcrm.dto.BookingRequest;
import com.zevs.hotelcrm.repository.*;
import com.zevs.hotelcrm.service.BookingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class BookingServiceTest {

    private BookingRepository bookingRepository;
    private RoomRepository roomRepository;
    private GuestRepository guestRepository;
    private EmployeeRepository employeeRepository;
    private BookingService bookingService;

    private Room room;
    private Guest guest;

    @BeforeEach
    void setUp() {
        bookingRepository = mock(BookingRepository.class);
        roomRepository = mock(RoomRepository.class);
        guestRepository = mock(GuestRepository.class);
        employeeRepository = mock(EmployeeRepository.class);
        bookingService = new BookingService(bookingRepository, roomRepository, guestRepository, employeeRepository);

        room = new Room();
        room.setId(1L);
        room.setNumber("101");
        room.setCategory("STANDARD");
        room.setCapacity(2);
        room.setPricePerNight(new BigDecimal("3500.00"));
        room.setActive(true);

        guest = new Guest();
        guest.setId(1L);
        guest.setFullName("Иван Иванов");
        guest.setPhone("+79990001122");
        guest.setEmail("ivan@example.com");
    }

    @Test
    void createBookingCalculatesTotalAndSetsPending() {
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));
        when(guestRepository.findById(1L)).thenReturn(Optional.of(guest));
        when(employeeRepository.findByUsername("admin")).thenReturn(Optional.empty());
        when(bookingRepository.saveAndFlush(any(Booking.class))).thenAnswer(inv -> {
            Booking b = inv.getArgument(0);
            b.setId(10L);
            return b;
        });

        BookingRequest request = new BookingRequest(
                1L, 1L,
                LocalDate.of(2026, 12, 20),
                LocalDate.of(2026, 12, 23)
        );

        Booking booking = bookingService.create(request, "admin");

        assertEquals(10L, booking.getId());
        assertEquals(BookingStatus.PENDING, booking.getStatus());
        assertEquals(new BigDecimal("3500.00"), booking.getNightlyRate());
        assertEquals(new BigDecimal("10500.00"), booking.getTotalAmount());
    }

    @Test
    void createBookingRejectsInvalidDates() {
        BookingRequest request = new BookingRequest(
                1L, 1L,
                LocalDate.of(2026, 12, 23),
                LocalDate.of(2026, 12, 20)
        );

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> bookingService.create(request, "admin"));
        assertEquals(400, ex.getStatusCode().value());
    }

    @Test
    void createBookingRejectsInactiveRoom() {
        room.setActive(false);
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));
        when(guestRepository.findById(1L)).thenReturn(Optional.of(guest));

        BookingRequest request = new BookingRequest(
                1L, 1L,
                LocalDate.of(2026, 12, 20),
                LocalDate.of(2026, 12, 23)
        );

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> bookingService.create(request, "admin"));
        assertEquals(400, ex.getStatusCode().value());
    }

    @Test
    void createBookingMapsDbOverlapToConflict() {
        when(roomRepository.findById(1L)).thenReturn(Optional.of(room));
        when(guestRepository.findById(1L)).thenReturn(Optional.of(guest));
        when(employeeRepository.findByUsername("admin")).thenReturn(Optional.empty());
        when(bookingRepository.saveAndFlush(any(Booking.class)))
                .thenThrow(new DataIntegrityViolationException("overlap"));

        BookingRequest request = new BookingRequest(
                1L, 1L,
                LocalDate.of(2026, 12, 20),
                LocalDate.of(2026, 12, 23)
        );

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> bookingService.create(request, "admin"));
        assertEquals(409, ex.getStatusCode().value());
    }

    @Test
    void checkInRequiresConfirmedStatus() {
        Booking booking = new Booking();
        booking.setId(5L);
        booking.setStatus(BookingStatus.PENDING);
        when(bookingRepository.findById(5L)).thenReturn(Optional.of(booking));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> bookingService.checkIn(5L));
        assertEquals(400, ex.getStatusCode().value());
    }

    @Test
    void checkOutRequiresCheckedInStatus() {
        Booking booking = new Booking();
        booking.setId(6L);
        booking.setStatus(BookingStatus.CONFIRMED);
        when(bookingRepository.findById(6L)).thenReturn(Optional.of(booking));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> bookingService.checkOut(6L));
        assertEquals(400, ex.getStatusCode().value());
    }

    @Test
    void confirmOnlyFromPending() {
        Booking booking = new Booking();
        booking.setId(7L);
        booking.setStatus(BookingStatus.CHECKED_IN);
        when(bookingRepository.findById(7L)).thenReturn(Optional.of(booking));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> bookingService.confirm(7L));
        assertEquals(400, ex.getStatusCode().value());
    }

    @Test
    void cancelIsForbiddenAfterCheckOut() {
        Booking booking = new Booking();
        booking.setId(8L);
        booking.setStatus(BookingStatus.CHECKED_OUT);
        when(bookingRepository.findById(8L)).thenReturn(Optional.of(booking));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> bookingService.cancel(8L));
        assertEquals(400, ex.getStatusCode().value());
    }
}