package com.zevs.hotelcrm.controller;

import com.zevs.hotelcrm.dto.guest.GuestDto;
import com.zevs.hotelcrm.service.GuestService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/guests")
public class GuestController {
    private final GuestService service;

    public GuestController(GuestService service) {
        this.service = service;
    }

    @GetMapping
    public List<GuestDto> list(@RequestParam(defaultValue = "") String query) {
        return service.search(query);
    }

    @GetMapping("/{id}")
    public GuestDto get(@PathVariable long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GuestDto create(@Valid @RequestBody GuestDto.Input input) {
        return service.create(input);
    }

    @PutMapping("/{id}")
    public GuestDto update(@PathVariable long id, @Valid @RequestBody GuestDto.Input input) {
        return service.update(id, input);
    }
}
