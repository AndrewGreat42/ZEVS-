package com.zevs.hotelcrm.storage.room;

import com.zevs.hotelcrm.model.Room;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

import java.util.*;

public interface RoomRepository extends JpaRepository<Room, Long> {
    List<Room> findAllByOrderByNumberAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Room r where r.id=:id")
    Optional<Room> lockById(@Param("id") long id);
}
