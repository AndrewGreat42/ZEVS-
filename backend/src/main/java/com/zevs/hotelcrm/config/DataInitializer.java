package com.zevs.hotelcrm.config;

import com.zevs.hotelcrm.domain.Employee;
import com.zevs.hotelcrm.domain.Role;
import com.zevs.hotelcrm.repository.EmployeeRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
@Profile("demo")
public class DataInitializer {

    @Value("${app.demo.admin-password:admin123}")
    private String adminPassword;

    @Value("${app.demo.reception-password:reception123}")
    private String receptionPassword;

    @Bean
    public CommandLineRunner initEmployees(EmployeeRepository employeeRepository,
                                           PasswordEncoder passwordEncoder) {
        return args -> {
            if (employeeRepository.count() > 0) {
                return;
            }

            Employee admin = new Employee();
            admin.setUsername("admin");
            admin.setPasswordHash(passwordEncoder.encode(adminPassword));
            admin.setRole(Role.ADMIN);
            admin.setActive(true);
            employeeRepository.save(admin);

            Employee reception = new Employee();
            reception.setUsername("reception");
            reception.setPasswordHash(passwordEncoder.encode(receptionPassword));
            reception.setRole(Role.RECEPTIONIST);
            reception.setActive(true);
            employeeRepository.save(reception);
        };
    }
}