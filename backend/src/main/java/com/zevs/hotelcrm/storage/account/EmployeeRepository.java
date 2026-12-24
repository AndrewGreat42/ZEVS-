package com.zevs.hotelcrm.storage.account;

import com.zevs.hotelcrm.model.Employee;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.*;

public interface EmployeeRepository extends JpaRepository<Employee, Long> {
    Optional<Employee> findByUsername(String username);

    boolean existsByUsernameIgnoreCase(String username);

    List<Employee> findAllByOrderByUsernameAsc();
}
