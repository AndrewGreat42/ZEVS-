package com.zevs.hotelcrm.service;

import com.zevs.hotelcrm.dto.auth.AccountDto;
import com.zevs.hotelcrm.enums.Role;
import com.zevs.hotelcrm.exception.Errors;
import com.zevs.hotelcrm.mappers.AccountMapper;
import com.zevs.hotelcrm.model.Actor;
import com.zevs.hotelcrm.model.CustomerAccount;
import com.zevs.hotelcrm.model.Employee;
import com.zevs.hotelcrm.model.Guest;
import com.zevs.hotelcrm.storage.account.CustomerAccountRepository;
import com.zevs.hotelcrm.storage.account.EmployeeRepository;

import java.nio.charset.StandardCharsets;
import java.util.*;

import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AccountService implements UserDetailsService {
    private final EmployeeRepository employees;
    private final CustomerAccountRepository customers;
    private final GuestService guests;
    private final PasswordEncoder encoder;

    public AccountService(EmployeeRepository employees, CustomerAccountRepository customers, GuestService guests, PasswordEncoder encoder) {
        this.employees = employees;
        this.customers = customers;
        this.guests = guests;
        this.encoder = encoder;
    }

    private static String email(String value) {
        return value.strip().toLowerCase(Locale.ROOT);
    }

    private String hash(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72)
            throw Errors.badRequest("Password must not exceed 72 UTF-8 bytes");
        return encoder.encode(password);
    }

    @Transactional
    public AccountDto.Me register(AccountDto.Register input) {
        String address = email(input.email());
        if (customers.existsByEmail(address) || employees.existsByUsernameIgnoreCase(address))
            throw Errors.conflict("Email is already registered");
        String passwordHash = hash(input.password());
        Guest guest = guests.createGuest(input.fullName(), input.phone(), address);
        CustomerAccount account = customers.saveAndFlush(new CustomerAccount(address, passwordHash, guest));
        return customerProfile(account);
    }

    @Override
    public UserDetails loadUserByUsername(String username) {
        Optional<Employee> employee = employees.findByUsername(username);
        if (employee.isPresent()) {
            Employee e = employee.get();
            return User.withUsername(e.getUsername()).password(e.passwordHash()).roles(e.role().name()).disabled(!e.active()).build();
        }
        CustomerAccount c = customers.findByEmail(email(username)).orElseThrow(() -> new UsernameNotFoundException("Account not found"));
        return User.withUsername(c.email()).password(c.passwordHash()).roles(Role.CUSTOMER.name()).disabled(!c.active()).build();
    }

    private CustomerAccount requireCustomer(String username) {
        return customers.findByEmail(email(username)).filter(CustomerAccount::active).orElseThrow(() -> Errors.forbidden("Customer account unavailable"));
    }

    public long customerGuestId(String username) {
        return requireCustomer(username).guest().getId();
    }

    public Employee requireEmployee(String username) {
        return employees.findByUsername(username).filter(Employee::active).orElseThrow(() -> Errors.forbidden("Employee account unavailable"));
    }

    private List<AccountDto.Authority> authorities(Role role) {
        return List.of(new AccountDto.Authority("ROLE_" + role.name()));
    }

    private AccountDto.Me customerProfile(CustomerAccount c) {
        Guest g = c.guest();
        return new AccountDto.Me(c.email(), g.getFullName(), c.email(), g.getPhone(), "", authorities(Role.CUSTOMER));
    }

    private AccountDto.Me employeeProfile(Employee e) {
        return new AccountDto.Me(e.getUsername(), e.displayName(), e.email(), e.phone(), e.avatar(), authorities(e.role()));
    }

    public AccountDto.Me me(Actor actor) {
        return actor.customer() ? customerProfile(requireCustomer(actor.username())) : employeeProfile(requireEmployee(actor.username()));
    }

    @Transactional
    public AccountDto.Me editEmployee(Actor actor, AccountDto.Profile input) {
        if (actor.customer()) throw Errors.forbidden("Employee profile required");
        Employee e = requireEmployee(actor.username());
        e.profile(input.displayName(), input.email(), input.phone(), normalizePhoto(input.avatar()));
        return employeeProfile(e);
    }

    public List<AccountDto.EmployeeView> employees() {
        return employees.findAllByOrderByUsernameAsc().stream().map(AccountMapper::from).toList();
    }

    @Transactional
    public AccountDto.EmployeeView createEmployee(AccountDto.EmployeeInput input) {
        if (input.role() == Role.CUSTOMER) throw Errors.badRequest("Use customer registration for customer accounts");
        if (employees.existsByUsernameIgnoreCase(input.username())) throw Errors.conflict("Username already exists");
        Employee e = employees.saveAndFlush(new Employee(input.username(), hash(input.password()), input.role(), input.displayName().strip(), input.email() == null ? "" : input.email().strip()));
        return AccountMapper.from(e);
    }

    @Transactional
    public void bootstrap(String username, String password, Role role, boolean rotate) {
        if (!username.matches("[a-zA-Z0-9._-]{3,80}") || password.length() < 12)
            throw new IllegalArgumentException("Bootstrap requires a valid username and password of at least 12 characters");
        Optional<Employee> existing = employees.findByUsername(username);
        if (existing.isPresent()) {
            Employee e = existing.get();
            if (e.role() != role) throw new IllegalStateException("Bootstrap username has another role");
            if (rotate) e.changePassword(hash(password));
            return;
        }
        if (employees.existsByUsernameIgnoreCase(username))
            throw new IllegalStateException("Bootstrap username conflicts with an existing user");
        employees.save(new Employee(username, hash(password), role, username, ""));
    }

    private String normalizePhoto(String value) {
        if (value.isEmpty()) return "";
        String prefix = "data:image/jpeg;base64,";
        if (!value.startsWith(prefix)) throw Errors.badRequest("JPEG image required");
        var readers = javax.imageio.ImageIO.getImageReadersByFormatName("JPEG");
        if (!readers.hasNext()) throw Errors.badRequest("JPEG reader unavailable");
        var reader = readers.next();
        try (var stream = new javax.imageio.stream.MemoryCacheImageInputStream(new java.io.ByteArrayInputStream(Base64.getDecoder().decode(value.substring(prefix.length()))))) {
            reader.setInput(stream);
            if (reader.getWidth(0) != 256 || reader.getHeight(0) != 256) throw new IllegalArgumentException();
            var out = new java.io.ByteArrayOutputStream();
            if (!javax.imageio.ImageIO.write(reader.read(0), "jpeg", out)) throw new IllegalArgumentException();
            return prefix + Base64.getEncoder().encodeToString(out.toByteArray());
        } catch (java.io.IOException | IllegalArgumentException ex) {
            throw Errors.badRequest("Invalid 256x256 JPEG image");
        } finally {
            reader.dispose();
        }
    }
}
