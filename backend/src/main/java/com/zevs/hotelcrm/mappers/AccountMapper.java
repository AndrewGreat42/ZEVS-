package com.zevs.hotelcrm.mappers;

import com.zevs.hotelcrm.dto.auth.AccountDto;
import com.zevs.hotelcrm.model.Employee;

public final class AccountMapper {
    private AccountMapper() {}

    public static AccountDto.EmployeeView from(Employee e) {
        return new AccountDto.EmployeeView(e.getId(), e.getUsername(), e.displayName(), e.email(), e.avatar(), e.role(), e.active());
    }
}
