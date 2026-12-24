package com.zevs.hotelcrm.model;

import jakarta.persistence.*;

import java.math.BigDecimal;

@Entity
@Table(name = "rooms")
public class Room {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true, length = 16)
    private String number;
    @Column(nullable = false, length = 40)
    private String category;
    @Column(nullable = false)
    private int capacity;
    @Column(name = "price_per_night", nullable = false, precision = 12, scale = 2)
    private BigDecimal pricePerNight;
    @Column(nullable = false)
    private boolean active = true;

    public Room() {
    }

    public void update(String number, String category, int capacity, BigDecimal pricePerNight, Boolean active) {
        this.number = number.strip();
        this.category = category.strip();
        this.capacity = capacity;
        this.pricePerNight = pricePerNight;
        if (active != null) this.active = active;
    }

    public Long getId() {
        return id;
    }

    public String getNumber() {
        return number;
    }

    public String getCategory() {
        return category;
    }

    public int getCapacity() {
        return capacity;
    }

    public BigDecimal getPricePerNight() {
        return pricePerNight;
    }

    public boolean isActive() {
        return active;
    }
}
