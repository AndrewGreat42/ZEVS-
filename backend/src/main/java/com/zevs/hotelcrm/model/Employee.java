package com.zevs.hotelcrm.model;

import com.zevs.hotelcrm.enums.Role;

import jakarta.persistence.*;

@Entity
@Table(name = "employees")
public class Employee {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true, length = 80)
    private String username;
    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role;
    @Column(nullable = false)
    private boolean active = true;
    @Column(name = "display_name", nullable = false, length = 100)
    private String displayName = "";
    @Column(nullable = false, length = 160)
    private String email = "";
    @Column(nullable = false, length = 40)
    private String phone = "";
    @Column(nullable = false, columnDefinition = "text")
    private String avatar = "";

    protected Employee() {
    }

    public Employee(String username, String passwordHash, Role role, String displayName, String email) {
        this.username = username;
        this.passwordHash = passwordHash;
        this.role = role;
        this.displayName = displayName;
        this.email = email;
    }

    public void profile(String displayName, String email, String phone, String avatar) {
        this.displayName = displayName.strip();
        this.email = email.strip();
        this.phone = phone.strip();
        this.avatar = avatar;
    }

    public void changePassword(String hash) {
        passwordHash = hash;
    }

    public Long getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    public String passwordHash() {
        return passwordHash;
    }

    public Role role() {
        return role;
    }

    public boolean active() {
        return active;
    }

    public String displayName() {
        return displayName;
    }

    public String email() {
        return email;
    }

    public String phone() {
        return phone;
    }

    public String avatar() {
        return avatar;
    }
}
