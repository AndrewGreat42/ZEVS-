package com.zevs.hotelcrm.model;

import com.zevs.hotelcrm.enums.Role;

import org.springframework.security.core.Authentication;

public record Actor(String username, Role role) {
    public static Actor from(Authentication auth) {
        Role role = auth.getAuthorities().stream()
                .map(a -> a.getAuthority()).filter(a -> a.startsWith("ROLE_"))
                .map(a -> Role.valueOf(a.substring(5))).findFirst().orElseThrow();
        return new Actor(auth.getName(), role);
    }

    public static boolean isCustomer(Authentication auth) {
        return from(auth).role() == Role.CUSTOMER;
    }

    public boolean customer() {
        return role == Role.CUSTOMER;
    }
}
