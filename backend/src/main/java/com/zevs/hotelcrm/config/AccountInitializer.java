package com.zevs.hotelcrm.config;

import com.zevs.hotelcrm.enums.Role;
import com.zevs.hotelcrm.service.AccountService;

import java.nio.charset.StandardCharsets;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.context.annotation.*;

@Configuration
class AccountInitializer {
    @Bean
    ApplicationRunner bootstrapAdmin(AccountService accountService,
                                     @Value("${ZEVS_ADMIN_USERNAME:admin}") String username,
                                     @Value("${ZEVS_ADMIN_PASSWORD:}") String password) {
        return args -> {
            if (!password.isBlank()) accountService.bootstrap(username, password, Role.ADMIN, false);
        };
    }

    @Bean
    @Profile("demo")
    ApplicationRunner demoEmployees(AccountService accountService, JdbcTemplate jdbc,
                                    @Value("${ZEVS_DEMO_ADMIN_PASSWORD}") String admin,
                                    @Value("${ZEVS_DEMO_DESK_PASSWORD}") String desk) {
        return args -> {
            if (admin.equals(desk) || !admin.matches("[!-~]{12,70}") || !desk.matches("[!-~]{12,70}"))
                throw new IllegalArgumentException("Set distinct demo passwords of 12 to 70 printable ASCII characters");
            accountService.bootstrap("demo-admin", admin, Role.ADMIN, true);
            accountService.bootstrap("demo-desk", desk, Role.RECEPTIONIST, true);
            var data = new ClassPathResource("demo/data.sql");
            jdbc.execute(data.getContentAsString(StandardCharsets.UTF_8));
        };
    }
}
