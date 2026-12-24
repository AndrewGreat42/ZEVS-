package com.zevs.hotelcrm.service;

import com.zevs.hotelcrm.enums.BookingStatus;
import com.zevs.hotelcrm.enums.Role;
import com.zevs.hotelcrm.model.DateRange;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import static org.junit.jupiter.api.Assertions.*;
class BookingRulesTest {
    private final LocalDate today=LocalDate.of(2027,1,1);
    private BookingStatus move(BookingStatus current,String action,Role role,LocalDate start,LocalDate end){
        return BookingRules.transition(current,action,role,start,end,today);
    }
    @Test void lifecycle(){
        assertEquals(BookingStatus.CONFIRMED,move(BookingStatus.PENDING,"confirm",Role.RECEPTIONIST,today,today.plusDays(2)));
        assertEquals(BookingStatus.CHECKED_IN,move(BookingStatus.CONFIRMED,"check-in",Role.RECEPTIONIST,today,today.plusDays(2)));
        assertEquals(BookingStatus.CHECKED_OUT,move(BookingStatus.CHECKED_IN,"check-out",Role.RECEPTIONIST,today,today.plusDays(2)));
    }
    @Test void customerCannotConfirm(){
        assertEquals(403,assertThrows(ResponseStatusException.class,()->move(BookingStatus.PENDING,"confirm",Role.CUSTOMER,today,today.plusDays(2))).getStatusCode().value());
    }
    @Test void customerCanCancelBeforeCheckIn(){
        assertEquals(BookingStatus.CANCELLED,move(BookingStatus.CONFIRMED,"cancel",Role.CUSTOMER,today,today.plusDays(2)));
        assertThrows(ResponseStatusException.class,()->move(BookingStatus.CHECKED_IN,"cancel",Role.CUSTOMER,today,today.plusDays(2)));
    }
    @Test void adminCannotCancelCompletedOrActiveStay(){
        assertThrows(ResponseStatusException.class,()->move(BookingStatus.CHECKED_IN,"cancel",Role.ADMIN,today,today.plusDays(2)));
        assertThrows(ResponseStatusException.class,()->move(BookingStatus.CHECKED_OUT,"cancel",Role.ADMIN,today,today.plusDays(2)));
    }
    @Test void checkInMustBeWithinStay(){
        assertThrows(ResponseStatusException.class,()->move(BookingStatus.CONFIRMED,"check-in",Role.RECEPTIONIST,today.plusDays(1),today.plusDays(2)));
        assertThrows(ResponseStatusException.class,()->move(BookingStatus.CONFIRMED,"check-in",Role.RECEPTIONIST,today.minusDays(1),today));
    }
    @Test void datesAndNights(){
        assertEquals(2,new DateRange(today,today.plusDays(2)).nights());
        assertThrows(ResponseStatusException.class,()->new DateRange(today,today));
    }
}
