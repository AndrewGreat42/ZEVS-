package com.zevs.hotelcrm.model;

import jakarta.persistence.*;

import java.time.LocalDate;

@Entity
@Table(name = "room_blocks")
public class RoomBlock {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;
    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by", nullable = false)
    private Employee createdBy;
    @Column(name = "check_in", nullable = false)
    private LocalDate checkIn;
    @Column(name = "check_out", nullable = false)
    private LocalDate checkOut;
    @Column(nullable = false, length = 500)
    private String reason;

    protected RoomBlock() {
    }

    public RoomBlock(Room room, Employee createdBy, DateRange dates, String reason) {
        this.room = room;
        this.createdBy = createdBy;
        checkIn = dates.checkIn();
        checkOut = dates.checkOut();
        this.reason = reason.strip();
    }

    public Long id() {
        return id;
    }

    public Room room() {
        return room;
    }

    public Employee creator() {
        return createdBy;
    }

    public LocalDate checkIn() {
        return checkIn;
    }

    public LocalDate checkOut() {
        return checkOut;
    }

    public String reason() {
        return reason;
    }
}
