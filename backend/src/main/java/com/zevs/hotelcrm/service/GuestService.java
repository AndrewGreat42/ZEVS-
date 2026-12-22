package com.zevs.hotelcrm.service;

import com.zevs.hotelcrm.domain.Guest;
import com.zevs.hotelcrm.dto.GuestRequest;
import com.zevs.hotelcrm.repository.GuestRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class GuestService {

    private final GuestRepository guestRepository;

    public GuestService(GuestRepository guestRepository) {
        this.guestRepository = guestRepository;
    }

    public List<Guest> search(String query) {
        if (query == null || query.isBlank()) {
            return guestRepository.findAll();
        }
        return guestRepository.findByFullNameContainingIgnoreCaseOrPhoneContainingIgnoreCase(query, query);
    }

    public Guest findById(Long id) {
        return guestRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Guest not found"));
    }

    public Guest create(GuestRequest request) {
        Guest guest = new Guest();
        apply(guest, request);
        return guestRepository.save(guest);
    }

    public Guest update(Long id, GuestRequest request) {
        Guest guest = findById(id);
        apply(guest, request);
        return guestRepository.save(guest);
    }

    private void apply(Guest guest, GuestRequest request) {
        guest.setFullName(request.fullName());
        guest.setPhone(request.phone());
        guest.setEmail(request.email());
    }
}