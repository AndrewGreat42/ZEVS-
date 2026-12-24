package com.zevs.hotelcrm.model;

import com.zevs.hotelcrm.enums.BookingStatus;
import com.zevs.hotelcrm.exception.Errors;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.*;

@Entity
@Table(name = "bookings")
public class Booking {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;
    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "guest_id", nullable = false)
    private Guest guest;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private Employee createdBy;
    @Column(name = "check_in", nullable = false)
    private LocalDate checkIn;
    @Column(name = "check_out", nullable = false)
    private LocalDate checkOut;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BookingStatus status = BookingStatus.PENDING;
    @Column(name = "nightly_rate", nullable = false, precision = 12, scale = 2)
    private BigDecimal nightlyRate;
    @Column(name = "total_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmount;
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected Booking() {
    }

    public Booking(Room room, Guest guest, Employee creator, DateRange dates) {
        this.guest = guest;
        createdBy = creator;
        reschedule(room, dates);
    }

    public void reschedule(Room room, DateRange dates) {
        if (this.room == null || !this.room.getId().equals(room.getId())) nightlyRate = room.getPricePerNight();
        this.room = room;
        checkIn = dates.checkIn();
        checkOut = dates.checkOut();
        totalAmount = nightlyRate.multiply(BigDecimal.valueOf(dates.nights()));
        if (totalAmount.precision() - totalAmount.scale() > 10)
            throw Errors.badRequest("Total amount exceeds supported range");
    }

    public void changeStatus(BookingStatus next) {
        status = next;
    }

    public Long id() {
        return id;
    }

    public Room room() {
        return room;
    }

    public Guest guest() {
        return guest;
    }

    public LocalDate checkIn() {
        return checkIn;
    }

    public LocalDate checkOut() {
        return checkOut;
    }

    public BookingStatus status() {
        return status;
    }

    public BigDecimal nightlyRate() {
        return nightlyRate;
    }

    public BigDecimal totalAmount() {
        return totalAmount;
    }
}
