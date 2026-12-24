package com.zevs.hotelcrm.storage.booking;

import com.zevs.hotelcrm.model.RoomBlock;

import java.time.LocalDate;
import java.util.*;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface RoomBlockRepository extends JpaRepository<RoomBlock, Long> {
    @Query("select count(b)>0 from RoomBlock b where b.room.id=:roomId and b.checkIn<:end and b.checkOut>:start")
    boolean overlaps(@Param("roomId") long roomId, @Param("start") LocalDate start, @Param("end") LocalDate end);

    @Query("select distinct b.room.id from RoomBlock b where b.checkIn<:end and b.checkOut>:start")
    Set<Long> unavailable(@Param("start") LocalDate start, @Param("end") LocalDate end);

    List<RoomBlock> findByRoomIdOrderByCheckInAsc(long roomId);

    Optional<RoomBlock> findByIdAndRoomId(long id, long roomId);
}
