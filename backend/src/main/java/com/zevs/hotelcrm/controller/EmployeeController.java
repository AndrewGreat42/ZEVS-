package com.zevs.hotelcrm.controller;

import com.zevs.hotelcrm.dto.auth.AccountDto;
import com.zevs.hotelcrm.service.AccountService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/employees")
public class EmployeeController {
    private final AccountService service;

    public EmployeeController(AccountService service) {
        this.service = service;
    }

    @GetMapping
    public List<AccountDto.EmployeeView> list() {
        return service.employees();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AccountDto.EmployeeView create(@Valid @RequestBody AccountDto.EmployeeInput input) {
        return service.createEmployee(input);
    }
}
