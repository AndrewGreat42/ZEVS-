package com.zevs.hotelcrm.web;

import com.zevs.hotelcrm.dto.GuestRequest;
import com.zevs.hotelcrm.dto.GuestResponse;
import com.zevs.hotelcrm.service.GuestService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/guests")
public class GuestController {

    private final GuestService guestService;

    public GuestController(GuestService guestService) {
        this.guestService = guestService;
    }

    @GetMapping
    public List<GuestResponse> search(@RequestParam(required = false) String query) {
        return guestService.search(query).stream().map(GuestResponse::from).toList();
    }

    @GetMapping("/{id}")
    public GuestResponse get(@PathVariable Long id) {
        return GuestResponse.from(guestService.findById(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GuestResponse create(@Valid @RequestBody GuestRequest request) {
        return GuestResponse.from(guestService.create(request));
    }

    @PutMapping("/{id}")
    public GuestResponse update(@PathVariable Long id, @Valid @RequestBody GuestRequest request) {
        return GuestResponse.from(guestService.update(id, request));
    }
}