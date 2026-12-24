package com.zevs.hotelcrm.controller;

import com.zevs.hotelcrm.dto.booking.BlockDto;
import com.zevs.hotelcrm.model.Actor;
import com.zevs.hotelcrm.service.BookingService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/rooms/{roomId}/blocks")
public class BlockController {
    private final BookingService service;

    public BlockController(BookingService service) {
        this.service = service;
    }

    @GetMapping
    public List<BlockDto> list(Authentication auth, @PathVariable long roomId) {
        return service.blocks(Actor.from(auth), roomId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BlockDto create(Authentication auth, @PathVariable long roomId, @Valid @RequestBody BlockDto.Input input) {
        return service.block(Actor.from(auth), roomId, input);
    }

    @DeleteMapping("/{blockId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(Authentication auth, @PathVariable long roomId, @PathVariable long blockId) {
        service.unblock(Actor.from(auth), roomId, blockId);
    }
}
