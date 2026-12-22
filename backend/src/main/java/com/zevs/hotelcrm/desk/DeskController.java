package com.zevs.hotelcrm.desk;

import com.zevs.hotelcrm.domain.BookingStatus;
import java.math.BigDecimal;
import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
class DeskController {
    private final JdbcTemplate db;

    DeskController(JdbcTemplate db) {
        this.db = db;
    }

    @GetMapping("/auth/csrf")
    CsrfToken csrf(CsrfToken token) {
        return token;
    }

    @GetMapping("/auth/me")
    Map<String, Object> me(Authentication auth) {
        var result = db.queryForMap("""
            SELECT username, display_name AS "displayName", phone, email, avatar
            FROM employees WHERE username=? AND active
            """, auth.getName());
        result.put("roles", auth.getAuthorities());
        return result;
    }

    record Profile(@NotNull @Size(max=100) String displayName,
                   @NotNull @Email @Size(max=160) String email,
                   @NotNull @Size(max=40) String phone,
                   @NotNull @Size(max=200000) String avatar) {}

    @PutMapping("/auth/me")
    Map<String,Object> editProfile(Authentication auth, @Valid @RequestBody Profile profile) {
        String photo = normalizePhoto(profile.avatar());
        db.update("""
            UPDATE employees SET display_name=?, phone=?, email=?, avatar=?
            WHERE username=? AND active
            """, profile.displayName().strip(), profile.phone().strip(), profile.email().strip(),
            photo, auth.getName());
        return me(auth);
    }

    private String normalizePhoto(String value) {
        if (value.isEmpty()) return "";
        String prefix = "data:image/jpeg;base64,";
        if (!value.startsWith(prefix)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Требуется JPEG");
        var reader = javax.imageio.ImageIO.getImageReadersByFormatName("JPEG").next();
        try (var stream = new javax.imageio.stream.MemoryCacheImageInputStream(
                new java.io.ByteArrayInputStream(java.util.Base64.getDecoder().decode(value.substring(prefix.length()))))) {
            reader.setInput(stream);
            if (reader.getWidth(0) != 256 || reader.getHeight(0) != 256)
                throw new IllegalArgumentException();
            var out = new java.io.ByteArrayOutputStream();
            javax.imageio.ImageIO.write(reader.read(0), "jpeg", out);
            return prefix + java.util.Base64.getEncoder().encodeToString(out.toByteArray());
        } catch (java.io.IOException | IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Не удалось прочитать фото");
        } finally {
            reader.dispose();
        }
    }

    private static final String ROOM_COLUMNS =
        """
        r.id, r.number, r.category, r.capacity, r.price_per_night AS "pricePerNight", r.active
        """;

    @GetMapping("/rooms")
    List<Map<String, Object>> rooms(@RequestParam(required = false) String category) {
        return db.queryForList("SELECT " + ROOM_COLUMNS + """
            FROM rooms r WHERE (?::text IS NULL OR lower(r.category) = lower(?)) ORDER BY r.number
            """, category, category);
    }

    @GetMapping("/rooms/{id}")
    Map<String, Object> room(@PathVariable long id) {
        return firstOrNotFound(db.queryForList("SELECT " + ROOM_COLUMNS + " FROM rooms r WHERE r.id = ?", id));
    }

    @GetMapping("/rooms/available")
    List<Map<String, Object>> available(@RequestParam LocalDate checkIn, @RequestParam LocalDate checkOut) {
        validateDates(checkIn, checkOut);
        return db.queryForList("SELECT " + ROOM_COLUMNS + """
            FROM rooms r
            WHERE r.active AND NOT EXISTS (
                SELECT 1 FROM bookings b WHERE b.room_id = r.id AND b.status <> 'CANCELLED'
                AND daterange(b.check_in, b.check_out, '[)') && daterange(?, ?, '[)')
            )
            ORDER BY r.number
            """, checkIn, checkOut);
    }

    record RoomInput(@NotBlank @Size(max = 16) String number, @NotBlank @Size(max = 40) String category,
        @Positive int capacity, @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal pricePerNight,
        Boolean active) {}

    @PostMapping("/rooms")
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, Object> createRoom(@Valid @RequestBody RoomInput input) {
        return db.queryForMap("""
            INSERT INTO rooms(number, category, capacity, price_per_night, active)
            VALUES (?, ?, ?, ?, COALESCE(?, true)) RETURNING id
            """, input.number().strip(), input.category().strip(), input.capacity(),
                 input.pricePerNight(), input.active());
    }

    @PutMapping("/rooms/{id}")
    Map<String, Object> updateRoom(@PathVariable long id, @Valid @RequestBody RoomInput input) {
        return firstOrNotFound(db.queryForList("""
            UPDATE rooms r SET number = ?, category = ?, capacity = ?, price_per_night = ?,
                active = COALESCE(?, r.active) WHERE r.id = ?
            RETURNING
            """ + ROOM_COLUMNS, input.number().strip(), input.category().strip(), input.capacity(),
                input.pricePerNight(), input.active(), id));
    }

    @GetMapping("/guests")
    List<Map<String, Object>> guests(@RequestParam(defaultValue="") String query) {
        return db.queryForList("""
            SELECT id, full_name AS "fullName", phone, email FROM guests
            WHERE strpos(lower(full_name), lower(?)) > 0 OR strpos(phone, ?) > 0
            ORDER BY full_name, id
            """, query, query);
    }

    record GuestInput(@NotBlank @Size(max=160) String fullName, @NotBlank @Size(max=40) String phone,
        @Email @Size(max=160) String email) {}

    @PostMapping("/guests")
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, Object> createGuest(@Valid @RequestBody GuestInput input) {
        return db.queryForMap("""
            INSERT INTO guests(full_name, phone, email) VALUES (?, ?, NULLIF(?, '')) RETURNING id
            """, input.fullName().strip(), input.phone().strip(), input.email());
    }

    @GetMapping("/guests/{id}")
    Map<String, Object> guest(@PathVariable long id) {
        return firstOrNotFound(db.queryForList("""
            SELECT id, full_name AS "fullName", phone, email FROM guests WHERE id = ?
            """, id));
    }

    @PutMapping("/guests/{id}")
    Map<String, Object> updateGuest(@PathVariable long id, @Valid @RequestBody GuestInput input) {
        return firstOrNotFound(db.queryForList("""
            UPDATE guests SET full_name = ?, phone = ?, email = NULLIF(?, '') WHERE id = ?
            RETURNING id, full_name AS "fullName", phone, email
            """, input.fullName().strip(), input.phone().strip(), input.email(), id));
    }

    private static final String BOOKING_DETAILS = """
        SELECT b.id, b.room_id AS "roomId", b.guest_id AS "guestId", r.number, g.full_name AS "fullName",
            b.check_in AS "checkIn", b.check_out AS "checkOut", b.status, b.nightly_rate AS "nightlyRate", b.total_amount AS "totalAmount"
        FROM bookings b JOIN rooms r ON b.room_id = r.id JOIN guests g ON b.guest_id = g.id
        """;

    @GetMapping("/bookings")
    List<Map<String, Object>> bookings(@RequestParam(required = false) BookingStatus status,
            @RequestParam(required = false) LocalDate checkIn,
            @RequestParam(required = false) LocalDate checkOut) {
        if (checkIn != null && checkOut != null) {
            validateDates(checkIn, checkOut);
        }
        String selectedStatus = status == null ? null : status.name();
        return db.queryForList(BOOKING_DETAILS + """
            WHERE (?::text IS NULL OR b.status = ?)
                AND (?::date IS NULL OR b.check_out > ?)
                AND (?::date IS NULL OR b.check_in < ?)
            ORDER BY b.id DESC
            """, selectedStatus, selectedStatus, checkIn, checkIn, checkOut, checkOut);
    }


    @GetMapping("/bookings/{id}")
    Map<String, Object> booking(@PathVariable long id) {
        return firstOrNotFound(db.queryForList(BOOKING_DETAILS + " WHERE b.id = ?", id));
    }

    record BookingInput(@Positive long roomId, @Positive long guestId,
        @NotNull LocalDate checkIn, @NotNull LocalDate checkOut) {}

    @PostMapping("/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, Object> createBooking(@Valid @RequestBody BookingInput input, Principal employee) {
        validateDates(input.checkIn(), input.checkOut());
        var rows = db.queryForList("""
            WITH selected_room AS (SELECT id, price_per_night FROM rooms WHERE id = ? AND active FOR SHARE)
            INSERT INTO bookings(room_id, guest_id, created_by, check_in, check_out, nightly_rate, total_amount)
            SELECT r.id, g.id, e.id, ?, ?, r.price_per_night, r.price_per_night * (?::date - ?::date)
            FROM selected_room r CROSS JOIN guests g CROSS JOIN employees e
            WHERE g.id = ? AND e.username = ? AND e.active
            RETURNING id, status, total_amount AS "totalAmount"
            """, input.roomId(), input.checkIn(), input.checkOut(), input.checkOut(), input.checkIn(),
                 input.guestId(), employee.getName());
        return rows.stream().findFirst().orElseThrow(() ->
            new ResponseStatusException(HttpStatus.NOT_FOUND, "Активный номер или гость не найден"));
    }

    record RescheduleInput(@Positive long roomId, @NotNull LocalDate checkIn, @NotNull LocalDate checkOut) {}

    @PutMapping("/bookings/{id}")
    Map<String, Object> reschedule(@PathVariable long id, @Valid @RequestBody RescheduleInput input) {
        validateDates(input.checkIn(), input.checkOut());
        var rows = db.queryForList("""
            WITH selected_room AS (SELECT id, price_per_night FROM rooms WHERE id = ? AND active FOR SHARE)
            UPDATE bookings b SET room_id = r.id, check_in = ?, check_out = ?,
                nightly_rate = CASE WHEN b.room_id = r.id THEN b.nightly_rate ELSE r.price_per_night END,
                total_amount = (CASE WHEN b.room_id = r.id THEN b.nightly_rate ELSE r.price_per_night END)
                    * (?::date - ?::date)
            FROM selected_room r
            WHERE b.id = ? AND b.status IN ('PENDING', 'CONFIRMED')
            RETURNING b.id, b.status, b.nightly_rate AS "nightlyRate", b.total_amount AS "totalAmount"
            """, input.roomId(), input.checkIn(), input.checkOut(), input.checkOut(), input.checkIn(), id);
        if (!rows.isEmpty()) {
            return rows.getFirst();
        }
        var current = booking(id);
        if (!List.of("PENDING", "CONFIRMED").contains(current.get("status"))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Перенос возможен только до заселения");
        }
        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Активный номер не найден");
    }

    @GetMapping("/dashboard")
    Map<String, Object> dashboard(@RequestParam LocalDate date) {
        return db.queryForMap("""
            SELECT
                (SELECT count(*) FROM rooms WHERE active) AS "activeRooms",
                count(DISTINCT b.room_id) FILTER (WHERE r.active AND b.check_in <= d.day AND b.check_out > d.day)
                    AS "occupiedRooms",
                count(*) FILTER (WHERE b.check_in = d.day) AS "arrivals",
                count(*) FILTER (WHERE b.check_out = d.day) AS "departures"
            FROM (SELECT ?::date AS day) d
            LEFT JOIN bookings b ON b.status <> 'CANCELLED' AND b.check_in <= d.day AND b.check_out >= d.day
            LEFT JOIN rooms r ON r.id = b.room_id
            """, date);
    }

    private void validateDates(LocalDate checkIn, LocalDate checkOut) {
        if (!checkOut.isAfter(checkIn)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Выезд должен быть позже заезда");
        }
    }

    private Map<String, Object> firstOrNotFound(List<Map<String, Object>> rows) {
        return rows.stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @PostMapping("/bookings/{id}/{action:confirm|cancel|check-in|check-out}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void advance(@PathVariable long id, @PathVariable String action) {
        int count = switch (action) {
            case "confirm" -> transition(id, "CONFIRMED", "PENDING", "PENDING");
            case "cancel" -> transition(id, "CANCELLED", "PENDING", "CONFIRMED");
            case "check-in" -> {
                LocalDate today = LocalDate.now(java.time.ZoneId.of("Europe/Moscow"));
                yield db.update("""
                    UPDATE bookings SET status = 'CHECKED_IN'
                    WHERE id = ? AND status = 'CONFIRMED' AND check_in <= ? AND check_out > ?
                    """, id, today, today);
            }
            case "check-out" -> transition(id, "CHECKED_OUT", "CHECKED_IN", "CHECKED_IN");
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        };
        if (count == 0) {
            if (Boolean.FALSE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM bookings WHERE id = ?)",
                    Boolean.class, id))) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            }
            if ("check-in".equals(action)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Заселение возможно только по подтверждённой брони с даты заезда до дня выезда");
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Переход из текущего статуса запрещён");
        }
    }

    private int transition(long id, String target, String first, String second) {
        return db.update("UPDATE bookings SET status = ? WHERE id = ? AND status IN (?, ?)",
            target, id, first, second);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<Map<String, String>> conflict(DataIntegrityViolationException error) {
        if (error.getMostSpecificCause() instanceof java.sql.SQLException sql) {
            if ("23P01".equals(sql.getSQLState())) {
                return ResponseEntity.status(HttpStatus.CONFLICT).body(
                    Map.of("code", "ROOM_NOT_AVAILABLE", "message", "Номер уже забронирован на эти даты"));
            }
            if ("23505".equals(sql.getSQLState())) {
                return ResponseEntity.status(HttpStatus.CONFLICT).body(
                    Map.of("code", "DUPLICATE", "message", "Запись с таким номером уже существует"));
            }
            if ("22003".equals(sql.getSQLState())) {
                return ResponseEntity.badRequest().body(Map.of("message", "Сумма выходит за допустимый диапазон"));
            }
        }
        return ResponseEntity.status(HttpStatus.CONFLICT).body(
            Map.of("code", "DATA_CONFLICT", "message", "Запись нарушает ограничения базы данных"));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> apiError(ResponseStatusException error) {
        return ResponseEntity.status(error.getStatusCode()).body(
            Map.of("message", error.getReason() == null ? "Запись не найдена" : error.getReason()));
    }
}
