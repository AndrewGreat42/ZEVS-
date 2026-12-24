package com.zevs.hotelcrm.service;

import com.zevs.hotelcrm.dto.guest.GuestDto;
import com.zevs.hotelcrm.exception.Errors;
import com.zevs.hotelcrm.mappers.GuestMapper;
import com.zevs.hotelcrm.model.Guest;
import com.zevs.hotelcrm.storage.guest.GuestRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class GuestService {
    private final GuestRepository repository;

    public GuestService(GuestRepository repository) {
        this.repository = repository;
    }

    public Guest require(long id) {
        return repository.findById(id).orElseThrow(() -> Errors.notFound("Guest not found"));
    }

    public GuestDto get(long id) {
        return GuestMapper.from(require(id));
    }

    public List<GuestDto> search(String query) {
        return repository.findByFullNameContainingIgnoreCaseOrPhoneContainingOrderByFullNameAscIdAsc(query, query).stream().map(GuestMapper::from).toList();
    }

    @Transactional
    public GuestDto create(GuestDto.Input input) {
        return GuestMapper.from(createGuest(input.fullName(), input.phone(), input.email()));
    }

    @Transactional
    public Guest createGuest(String fullName, String phone, String email) {
        return repository.save(new Guest(fullName, phone, email));
    }

    @Transactional
    public GuestDto update(long id, GuestDto.Input input) {
        Guest guest = require(id);
        guest.update(input.fullName(), input.phone(), input.email());
        return GuestMapper.from(guest);
    }
}
