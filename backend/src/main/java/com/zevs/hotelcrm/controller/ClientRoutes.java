package com.zevs.hotelcrm.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
class ClientRoutes {
    @GetMapping("/login")
    String login() {
        return "forward:/index.html";
    }
}
