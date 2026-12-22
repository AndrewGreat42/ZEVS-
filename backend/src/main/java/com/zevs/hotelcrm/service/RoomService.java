package com.zevs.hotelcrm.service;

import com.zevs.hotelcrm.domain.Room;
import com.zevs.hotelcrm.dto.RoomRequest;
import com.zevs.hotelcrm.repository.RoomRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class RoomService {

    private final RoomRepository roomRepository;

    public RoomService(RoomRepository roomRepository) {
        this.roomRepository = roomRepository;
    }

    public List<Room> findAll(boolean onlyActive) {
        return onlyActive ? roomRepository.findByActiveTrue() : roomRepository.findAll();
    }

    public Room findById(Long id) {
        return roomRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Room not found"));
    }

    public Room create(RoomRequest request) {
        if (roomRepository.existsByNumber(request.number())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Room number already exists");
        }
        Room room = new Room();
        apply(room, request);
        return roomRepository.save(room);
    }

    public Room update(Long id, RoomRequest request) {
        Room room = findById(id);
        apply(room, request);
        return roomRepository.save(room);
    }

    public void deactivate(Long id) {
        Room room = findById(id);
        room.setActive(false);
        roomRepository.save(room);
    }

    private void apply(Room room, RoomRequest request) {
        room.setNumber(request.number());
        room.setCategory(request.category());
        room.setCapacity(request.capacity());
        room.setPricePerNight(request.pricePerNight());
        if (request.active() != null) {
            room.setActive(request.active());
        }
    }
}