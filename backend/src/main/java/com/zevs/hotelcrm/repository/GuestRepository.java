package com.zevs.hotelcrm.repository;

import com.zevs.hotelcrm.domain.Guest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GuestRepository extends JpaRepository<Guest, Long> {
    List<Guest> findByFullNameContainingIgnoreCaseOrPhoneContainingIgnoreCase(String fullName, String phone);
}