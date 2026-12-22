package com.zevs.hotelcrm.service;

import com.zevs.hotelcrm.domain.*;
import com.zevs.hotelcrm.dto.BookingRequest;
import com.zevs.hotelcrm.dto.BookingResponse;
import com.zevs.hotelcrm.dto.SummaryResponse;
import com.zevs.hotelcrm.repository.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
public class BookingService {

    private static final ZoneId MOSCOW = ZoneId.of("Europe/Moscow");

    private final BookingRepository bookingRepository;
    private final RoomRepository roomRepository;
    private final GuestRepository guestRepository;
    private final EmployeeRepository employeeRepository;

    public BookingService(BookingRepository bookingRepository,
                          RoomRepository roomRepository,
                          GuestRepository guestRepository,
                          EmployeeRepository employeeRepository) {
        this.bookingRepository = bookingRepository;
        this.roomRepository = roomRepository;
        this.guestRepository = guestRepository;
        this.employeeRepository = employeeRepository;
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> findAll(BookingStatus status) {
        List<Booking> bookings = status == null
                ? bookingRepository.findAllWithDetails()
                : bookingRepository.findByStatusWithDetails(status);
        return bookings.stream().map(BookingResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public BookingResponse findById(Long id) {
        return BookingResponse.from(findEntityById(id));
    }

    private Booking findEntityById(Long id) {
        return bookingRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found"));
    }

    @Transactional
    public BookingResponse create(BookingRequest request, String username) {
        if (!request.checkOut().isAfter(request.checkIn())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "checkOut must be after checkIn");
        }

        Room room = roomRepository.findById(request.roomId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Room not found"));
        if (!room.isActive()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Room is inactive");
        }

        Guest guest = guestRepository.findById(request.guestId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Guest not found"));

        Employee employee = employeeRepository.findByUsername(username).orElse(null);

        long nights = ChronoUnit.DAYS.between(request.checkIn(), request.checkOut());
        BigDecimal total = room.getPricePerNight().multiply(BigDecimal.valueOf(nights));

        Booking booking = new Booking();
        booking.setRoom(room);
        booking.setGuest(guest);
        booking.setCreatedBy(employee);
        booking.setCheckIn(request.checkIn());
        booking.setCheckOut(request.checkOut());
        booking.setStatus(BookingStatus.PENDING);
        booking.setNightlyRate(room.getPricePerNight());
        booking.setTotalAmount(total);

        try {
            Booking saved = bookingRepository.saveAndFlush(booking);
            return BookingResponse.from(findEntityById(saved.getId()));
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Room is already booked for these dates");
        }
    }

    @Transactional
    public BookingResponse confirm(Long id) {
        Booking booking = findEntityById(id);
        if (booking.getStatus() != BookingStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only PENDING booking can be confirmed");
        }
        booking.setStatus(BookingStatus.CONFIRMED);
        bookingRepository.save(booking);
        return BookingResponse.from(booking);
    }

    @Transactional
    public BookingResponse cancel(Long id) {
        Booking booking = findEntityById(id);
        if (booking.getStatus() != BookingStatus.PENDING && booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot cancel booking in status " + booking.getStatus());
        }
        booking.setStatus(BookingStatus.CANCELLED);
        bookingRepository.save(booking);
        return BookingResponse.from(booking);
    }

    @Transactional
    public BookingResponse checkIn(Long id) {
        Booking booking = findEntityById(id);
        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only CONFIRMED booking can be checked in");
        }
        LocalDate today = LocalDate.now(MOSCOW);
        if (today.isBefore(booking.getCheckIn()) || !today.isBefore(booking.getCheckOut())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Check-in is allowed only within booking dates");
        }
        booking.setStatus(BookingStatus.CHECKED_IN);
        bookingRepository.save(booking);
        return BookingResponse.from(booking);
    }

    @Transactional
    public BookingResponse checkOut(Long id) {
        Booking booking = findEntityById(id);
        if (booking.getStatus() != BookingStatus.CHECKED_IN) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only CHECKED_IN booking can be checked out");
        }
        booking.setStatus(BookingStatus.CHECKED_OUT);
        bookingRepository.save(booking);
        return BookingResponse.from(booking);
    }

    @Transactional(readOnly = true)
    public List<Room> findAvailableRooms(LocalDate checkIn, LocalDate checkOut) {
        if (!checkOut.isAfter(checkIn)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "checkOut must be after checkIn");
        }
        return roomRepository.findByActiveTrue().stream()
                .filter(room -> !bookingRepository.existsOverlapping(room.getId(), checkIn, checkOut))
                .toList();
    }

    @Transactional(readOnly = true)
    public SummaryResponse summary() {
        return new SummaryResponse(
                bookingRepository.countByStatus(BookingStatus.PENDING),
                bookingRepository.countByStatus(BookingStatus.CONFIRMED),
                bookingRepository.countByStatus(BookingStatus.CHECKED_IN),
                bookingRepository.countByStatus(BookingStatus.CHECKED_OUT),
                bookingRepository.countByStatus(BookingStatus.CANCELLED),
                roomRepository.findByActiveTrue().size(),
                roomRepository.count()
        );
    }
}