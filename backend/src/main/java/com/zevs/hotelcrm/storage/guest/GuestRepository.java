package com.zevs.hotelcrm.storage.guest;

import com.zevs.hotelcrm.model.Guest;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface GuestRepository extends JpaRepository<Guest,Long> {
    List<Guest> findByFullNameContainingIgnoreCaseOrPhoneContainingOrderByFullNameAscIdAsc(String name,String phone);
}
