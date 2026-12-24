package com.zevs.hotelcrm.controller;

import com.zevs.hotelcrm.dto.room.RoomDto;
import com.zevs.hotelcrm.model.Actor;
import com.zevs.hotelcrm.service.RoomService;

import jakarta.validation.Valid;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/rooms")
public class RoomController {
    private final RoomService rooms;

    public RoomController(RoomService rooms) {
        this.rooms = rooms;
    }

    @GetMapping
    public List<RoomDto> list(@RequestParam(required = false) String category, @RequestParam(required = false) Integer capacity, Authentication auth) {
        return rooms.list(category, capacity, Actor.isCustomer(auth));
    }

    @GetMapping("/{id}")
    public RoomDto get(@PathVariable long id, Authentication auth) {
        return rooms.get(id, Actor.isCustomer(auth));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoomDto create(@Valid @RequestBody RoomDto.Input input) {
        return rooms.create(input);
    }

    @PutMapping("/{id}")
    public RoomDto update(@PathVariable long id, @Valid @RequestBody RoomDto.Input input) {
        return rooms.update(id, input);
    }
}
