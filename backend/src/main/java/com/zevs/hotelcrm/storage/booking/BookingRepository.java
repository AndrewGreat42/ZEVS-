package com.zevs.hotelcrm.storage.booking;

import com.zevs.hotelcrm.enums.BookingStatus;
import com.zevs.hotelcrm.model.Booking;

import java.time.LocalDate;
import java.util.*;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.domain.Sort;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, Long>, JpaSpecificationExecutor<Booking> {
    @Override
    @EntityGraph(attributePaths = {"room", "guest"})
    List<Booking> findAll(Specification<Booking> spec, Sort sort);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.id=:id")
    Optional<Booking> lockById(@Param("id") long id);

    @Query("select count(b) > 0 from Booking b where b.room.id=:roomId and b.id<>:excludedId and b.status<>:cancelled and b.checkIn<:end and b.checkOut>:start")
    boolean overlaps(@Param("roomId") long roomId, @Param("excludedId") long excludedId, @Param("cancelled") BookingStatus cancelled,
                     @Param("start") LocalDate start, @Param("end") LocalDate end);

    @Query("select distinct b.room.id from Booking b where b.status<>:cancelled and b.checkIn<:end and b.checkOut>:start")
    Set<Long> unavailable(@Param("cancelled") BookingStatus cancelled, @Param("start") LocalDate start, @Param("end") LocalDate end);

    @Query("select b from Booking b join fetch b.room where b.status<>:cancelled and b.checkIn<=:day and b.checkOut>=:day")
    List<Booking> forDashboard(@Param("day") LocalDate day, @Param("cancelled") BookingStatus cancelled);
}
