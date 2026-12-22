package com.zevs.hotelcrm.repository;

import com.zevs.hotelcrm.domain.Booking;
import com.zevs.hotelcrm.domain.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    @Query("""
        select count(b) > 0 from Booking b
        where b.room.id = :roomId
          and b.status <> com.zevs.hotelcrm.domain.BookingStatus.CANCELLED
          and b.checkIn < :checkOut
          and b.checkOut > :checkIn
        """)
    boolean existsOverlapping(@Param("roomId") Long roomId,
                              @Param("checkIn") LocalDate checkIn,
                              @Param("checkOut") LocalDate checkOut);

    List<Booking> findByStatus(BookingStatus status);

    long countByStatus(BookingStatus status);

    @Query("select b from Booking b join fetch b.room join fetch b.guest where b.id = :id")
    Optional<Booking> findByIdWithDetails(@Param("id") Long id);

    @Query("select b from Booking b join fetch b.room join fetch b.guest order by b.id")
    List<Booking> findAllWithDetails();

    @Query("select b from Booking b join fetch b.room join fetch b.guest where b.status = :status order by b.id")
    List<Booking> findByStatusWithDetails(@Param("status") BookingStatus status);
}