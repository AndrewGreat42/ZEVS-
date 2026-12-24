package com.zevs.hotelcrm.service;

import com.zevs.hotelcrm.dto.room.RoomDto;
import com.zevs.hotelcrm.exception.Errors;
import com.zevs.hotelcrm.mappers.RoomMapper;
import com.zevs.hotelcrm.model.Room;
import com.zevs.hotelcrm.storage.room.RoomRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class RoomService {
    private final RoomRepository repository;

    public RoomService(RoomRepository repository) {
        this.repository = repository;
    }

    public List<Room> findRooms(String category, Integer capacity, boolean onlyActive) {
        if (capacity != null && (capacity < 1 || capacity > 3)) throw Errors.badRequest("capacity must be 1, 2 or 3");
        return repository.findAllByOrderByNumberAsc().stream()
                .filter(r -> !onlyActive || r.isActive())
                .filter(r -> category == null || r.getCategory().equalsIgnoreCase(category))
                .filter(r -> capacity == null || r.getCapacity() == capacity).toList();
    }

    public List<RoomDto> list(String category, Integer capacity, boolean onlyActive) {
        return findRooms(category, capacity, onlyActive).stream().map(RoomMapper::from).toList();
    }

    public RoomDto get(long id, boolean onlyActive) {
        Room r = repository.findById(id).orElseThrow(() -> Errors.notFound("Room not found"));
        if (onlyActive && !r.isActive()) throw Errors.notFound("Room not found");
        return RoomMapper.from(r);
    }

    @Transactional
    public Room lock(long id) {
        return repository.lockById(id).orElseThrow(() -> Errors.notFound("Room not found"));
    }

    @Transactional
    public Room lockActive(long id) {
        Room r = lock(id);
        if (!r.isActive()) throw Errors.conflict("Room is inactive");
        return r;
    }

    @Transactional
    public RoomDto create(RoomDto.Input input) {
        Room r = new Room();
        r.update(input.number(), input.category(), input.capacity(), input.pricePerNight(), input.active());
        return RoomMapper.from(repository.save(r));
    }

    @Transactional
    public RoomDto update(long id, RoomDto.Input input) {
        Room r = lock(id);
        r.update(input.number(), input.category(), input.capacity(), input.pricePerNight(), input.active());
        return RoomMapper.from(r);
    }
}
