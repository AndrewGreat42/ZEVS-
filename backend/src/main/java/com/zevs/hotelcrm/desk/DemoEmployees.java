package com.zevs.hotelcrm.desk;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
@Profile("demo")
class DemoEmployees {
    @Bean
    ApplicationRunner seedEmployees(JdbcTemplate db, PasswordEncoder encoder,
            @Value("${ZEVS_DEMO_ADMIN_PASSWORD}") String admin,
            @Value("${ZEVS_DEMO_DESK_PASSWORD}") String desk) {
        return args -> {
            if (!valid(admin) || !valid(desk) || admin.equals(desk)) {
                throw new IllegalArgumentException("Set distinct demo passwords of 12 to 70 printable ASCII characters");
            }
            insert(db, encoder, "demo-admin", admin, "ADMIN");
            insert(db, encoder, "demo-desk", desk, "RECEPTIONIST");
        };
    }

    private boolean valid(String value) {
        return value.matches("[!-~]{12,70}");
    }

    private void insert(JdbcTemplate db, PasswordEncoder encoder, String username, String password, String role) {
        db.update("""
            INSERT INTO employees (username, password_hash, role) VALUES (?, ?, ?)
            ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash
            WHERE employees.role = EXCLUDED.role
            """, username, encoder.encode(password), role);
    }
}
