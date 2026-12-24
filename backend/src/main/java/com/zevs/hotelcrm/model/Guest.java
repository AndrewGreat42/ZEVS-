package com.zevs.hotelcrm.model;

import jakarta.persistence.*;

@Entity
@Table(name = "guests")
public class Guest {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "full_name", nullable = false, length = 160)
    private String fullName;
    @Column(nullable = false, length = 40)
    private String phone;
    @Column(length = 160)
    private String email;

    protected Guest() {
    }

    public Guest(String fullName, String phone, String email) {
        update(fullName, phone, email);
    }

    public void update(String fullName, String phone, String email) {
        this.fullName = fullName.strip();
        this.phone = phone == null ? "" : phone.strip();
        this.email = email == null || email.isBlank() ? null : email.strip();
    }

    public Long getId() {
        return id;
    }

    public String getFullName() {
        return fullName;
    }

    public String getPhone() {
        return phone;
    }

    public String getEmail() {
        return email;
    }
}
