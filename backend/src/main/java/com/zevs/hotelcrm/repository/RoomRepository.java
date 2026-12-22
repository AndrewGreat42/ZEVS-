package com.zevs.hotelcrm.repository;

import com.zevs.hotelcrm.domain.Room;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RoomRepository extends JpaRepository<Room, Long> {
    Optional<Room> findByNumber(String number);
    List<Room> findByActiveTrue();
    boolean existsByNumber(String number);
}