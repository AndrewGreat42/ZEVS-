package com.zevs.hotelcrm.service;

import com.zevs.hotelcrm.dto.booking.BlockDto;
import com.zevs.hotelcrm.dto.booking.BookingDto;
import com.zevs.hotelcrm.dto.dashboard.DashboardDto;
import com.zevs.hotelcrm.dto.room.RoomDto;
import com.zevs.hotelcrm.enums.BookingStatus;
import com.zevs.hotelcrm.enums.Role;
import com.zevs.hotelcrm.exception.Errors;
import com.zevs.hotelcrm.mappers.BlockMapper;
import com.zevs.hotelcrm.mappers.BookingMapper;
import com.zevs.hotelcrm.mappers.RoomMapper;
import com.zevs.hotelcrm.model.Actor;
import com.zevs.hotelcrm.model.Booking;
import com.zevs.hotelcrm.model.DateRange;
import com.zevs.hotelcrm.model.Employee;
import com.zevs.hotelcrm.model.Guest;
import com.zevs.hotelcrm.model.Room;
import com.zevs.hotelcrm.model.RoomBlock;
import com.zevs.hotelcrm.storage.booking.BookingRepository;
import com.zevs.hotelcrm.storage.booking.RoomBlockRepository;

import java.time.*;
import java.util.*;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class BookingService {
    private static final ZoneId HOTEL_ZONE = ZoneId.of("Europe/Moscow");
    private final BookingRepository bookings;
    private final RoomBlockRepository blocks;
    private final RoomService rooms;
    private final GuestService guests;
    private final AccountService accounts;

    public BookingService(BookingRepository bookings, RoomBlockRepository blocks, RoomService rooms, GuestService guests, AccountService accounts) {
        this.bookings = bookings;
        this.blocks = blocks;
        this.rooms = rooms;
        this.guests = guests;
        this.accounts = accounts;
    }

    public List<BookingDto> list(Actor actor, BookingStatus status, LocalDate checkIn, LocalDate checkOut) {
        if (checkIn != null && checkOut != null) new DateRange(checkIn, checkOut);
        Specification<Booking> spec = (root, query, cb) -> cb.conjunction();
        if (status != null) spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), status));
        if (checkIn != null)
            spec = spec.and((root, query, cb) -> cb.greaterThan(root.<LocalDate>get("checkOut"), checkIn));
        if (checkOut != null)
            spec = spec.and((root, query, cb) -> cb.lessThan(root.<LocalDate>get("checkIn"), checkOut));
        if (actor.customer()) {
            long guestId = accounts.customerGuestId(actor.username());
            spec = spec.and((root, query, cb) -> cb.equal(root.get("guest").get("id"), guestId));
        }
        return bookings.findAll(spec, Sort.by(Sort.Direction.DESC, "id")).stream().map(BookingMapper::from).toList();
    }

    private Booking require(long id) {
        return bookings.findById(id).orElseThrow(() -> Errors.notFound("Booking not found"));
    }

    private Booking lock(long id) {
        return bookings.lockById(id).orElseThrow(() -> Errors.notFound("Booking not found"));
    }

    private void checkOwner(Actor actor, Booking booking) {
        if (actor.customer() && booking.guest().getId() != accounts.customerGuestId(actor.username()))
            throw Errors.notFound("Booking not found");
    }

    public BookingDto get(Actor actor, long id) {
        Booking b = require(id);
        checkOwner(actor, b);
        return BookingMapper.from(b);
    }

    @Transactional
    public BookingDto create(Actor actor, BookingDto.Input input) {
        DateRange dates = bookingDates(input.checkIn(), input.checkOut());
        long guestId;
        Employee creator = null;
        if (actor.customer()) {
            guestId = accounts.customerGuestId(actor.username());
            if (input.guestId() != null && input.guestId() != guestId)
                throw Errors.forbidden("Cannot book for another guest");
        } else {
            if (input.guestId() == null) throw Errors.badRequest("guestId is required for staff bookings");
            guestId = input.guestId();
            creator = accounts.requireEmployee(actor.username());
        }
        Guest guest = guests.require(guestId);
        Room room = rooms.lockActive(input.roomId());
        ensureAvailable(room.getId(), -1L, dates);
        return BookingMapper.from(bookings.saveAndFlush(new Booking(room, guest, creator, dates)));
    }

    @Transactional
    public BookingDto reschedule(Actor actor, long id, BookingDto.Reschedule input) {
        if (actor.customer()) throw Errors.forbidden("Staff role required");
        Booking b = lock(id);
        BookingRules.ensureReschedulable(b.status());
        DateRange dates = bookingDates(input.checkIn(), input.checkOut());
        long oldRoomId = b.room().getId(), newRoomId = input.roomId();
        // Lock both room calendars in ascending order to serialize transfers with other reservations and blocks.
        Room destination;
        if (oldRoomId < newRoomId) {
            rooms.lock(oldRoomId);
            destination = rooms.lockActive(newRoomId);
        } else if (oldRoomId > newRoomId) {
            destination = rooms.lockActive(newRoomId);
            rooms.lock(oldRoomId);
        } else destination = rooms.lockActive(newRoomId);
        ensureAvailable(newRoomId, id, dates);
        b.reschedule(destination, dates);
        bookings.flush();
        return BookingMapper.from(b);
    }

    @Transactional
    public void advance(Actor actor, long id, String action) {
        Booking b = lock(id);
        checkOwner(actor, b);
        b.changeStatus(BookingRules.transition(b.status(), action, actor.role(), b.checkIn(), b.checkOut(), LocalDate.now(HOTEL_ZONE)));
        bookings.flush();
    }

    private static DateRange bookingDates(LocalDate checkIn, LocalDate checkOut) {
        DateRange dates = new DateRange(checkIn, checkOut);
        if (checkIn.isBefore(LocalDate.now(HOTEL_ZONE)))
            throw Errors.badRequest("Check-in cannot be in the past");
        return dates;
    }

    private void ensureAvailable(long roomId, long excludedBooking, DateRange dates) {
        if (bookings.overlaps(roomId, excludedBooking, BookingStatus.CANCELLED, dates.checkIn(), dates.checkOut()) ||
                blocks.overlaps(roomId, dates.checkIn(), dates.checkOut())) throw new Errors.RoomUnavailable();
    }

    public List<RoomDto> available(LocalDate start, LocalDate end, String category, Integer capacity) {
        DateRange dates = new DateRange(start, end);
        Set<Long> unavailable = new HashSet<>(bookings.unavailable(BookingStatus.CANCELLED, dates.checkIn(), dates.checkOut()));
        unavailable.addAll(blocks.unavailable(dates.checkIn(), dates.checkOut()));
        return rooms.findRooms(category, capacity, true).stream().filter(r -> !unavailable.contains(r.getId())).map(RoomMapper::from).toList();
    }

    @Transactional
    public BlockDto block(Actor actor, long roomId, BlockDto.Input input) {
        requireAdmin(actor);
        DateRange dates = new DateRange(input.checkIn(), input.checkOut());
        Room room = rooms.lock(roomId);
        ensureAvailable(roomId, -1L, dates);
        return BlockMapper.from(blocks.saveAndFlush(new RoomBlock(room, accounts.requireEmployee(actor.username()), dates, input.reason())));
    }

    public List<BlockDto> blocks(Actor actor, long roomId) {
        requireAdmin(actor);
        rooms.get(roomId, false);
        return blocks.findByRoomIdOrderByCheckInAsc(roomId).stream().map(BlockMapper::from).toList();
    }

    @Transactional
    public void unblock(Actor actor, long roomId, long blockId) {
        requireAdmin(actor);
        rooms.lock(roomId);
        blocks.delete(blocks.findByIdAndRoomId(blockId, roomId).orElseThrow(() -> Errors.notFound("Room block not found")));
    }

    private void requireAdmin(Actor actor) {
        if (actor.role() != Role.ADMIN) throw Errors.forbidden("Administrator role required");
    }

    public DashboardDto dashboard(LocalDate date) {
        var active = rooms.findRooms(null, null, true);
        Set<Long> activeIds = new HashSet<>();
        active.forEach(room -> activeIds.add(room.getId()));
        var daily = bookings.forDashboard(date, BookingStatus.CANCELLED);
        long occupied = daily.stream().filter(b -> activeIds.contains(b.room().getId()) && b.checkOut().isAfter(date)).map(b -> b.room().getId()).distinct().count();
        long arrivals = daily.stream().filter(b -> b.checkIn().equals(date)).count();
        long departures = daily.stream().filter(b -> b.checkOut().equals(date)).count();
        long blocked = blocks.unavailable(date, date.plusDays(1)).stream().filter(activeIds::contains).count();
        return new DashboardDto(active.size(), occupied, arrivals, departures, blocked);
    }

}
