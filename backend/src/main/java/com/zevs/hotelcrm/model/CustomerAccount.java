package com.zevs.hotelcrm.model;

import jakarta.persistence.*;

@Entity
@Table(name = "customer_accounts")
public class CustomerAccount {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true, length = 160)
    private String email;
    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;
    @OneToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "guest_id", nullable = false, unique = true)
    private Guest guest;
    @Column(nullable = false)
    private boolean active = true;

    protected CustomerAccount() {
    }

    public CustomerAccount(String email, String passwordHash, Guest guest) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.guest = guest;
    }

    public String email() {
        return email;
    }

    public String passwordHash() {
        return passwordHash;
    }

    public Guest guest() {
        return guest;
    }

    public boolean active() {
        return active;
    }
}
