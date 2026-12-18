package com.zevs.hotelcrm.config;

import com.zevs.hotelcrm.domain.Employee;
import com.zevs.hotelcrm.repository.EmployeeRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SecurityConfig {

    @Bean
    SecurityFilterChain chain(HttpSecurity http) throws Exception {
        return http.authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.GET, "/", "/login", "/index.html", "/assets/**", "/zevs.svg").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/health", "/api/v1/auth/csrf").permitAll()
                .requestMatchers("/api/v1/auth/login").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/rooms").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/v1/rooms/**").hasRole("ADMIN")
                .anyRequest().authenticated())
            .formLogin(login -> login.loginProcessingUrl("/api/v1/auth/login")
                .successHandler((request, response, auth) -> response.setStatus(204))
                .failureHandler((request, response, error) -> response.setStatus(401)))
            .logout(logout -> logout.logoutUrl("/api/v1/auth/logout")
                .logoutSuccessHandler((request, response, auth) -> response.setStatus(204)))
            .httpBasic(Customizer.withDefaults())
            .exceptionHandling(errors -> errors.authenticationEntryPoint(
                (request, response, error) -> response.setStatus(401)))
            .build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public UserDetailsService userDetailsService(EmployeeRepository employeeRepository) {
        return username -> {
            Employee employee = employeeRepository.findByUsername(username)
                    .orElseThrow(() -> new UsernameNotFoundException("Employee not found: " + username));
            if (!employee.isActive()) {
                throw new UsernameNotFoundException("Employee is inactive: " + username);
            }
            return User.withUsername(employee.getUsername())
                    .password(employee.getPasswordHash())
                    .roles(employee.getRole().name())
                    .build();
        };
    }
}
