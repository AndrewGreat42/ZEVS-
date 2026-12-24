package com.zevs.hotelcrm.db;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.condition.EnabledIf;
import org.testcontainers.DockerClientFactory;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.postgresql.util.PSQLException;
import org.testcontainers.containers.PostgreSQLContainer;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@EnabledIf("databaseAvailable")
class BookingDatabaseTest {

    static PostgreSQLContainer<?> db;
    static String url, user, password;
    static boolean databaseAvailable() {
        return System.getenv("ZEVS_CONSTRAINT_DB_URL") != null || DockerClientFactory.instance().isDockerAvailable();
    }
    @AfterAll static void stopContainer() { if (db != null) db.stop(); }

    private Connection connection;

    @BeforeAll
    static void migrate() {
        if (System.getenv("ZEVS_CONSTRAINT_DB_URL") != null) {
            url = System.getenv("ZEVS_CONSTRAINT_DB_URL");
            user = System.getenv("ZEVS_TEST_DB_USER");
            password = java.util.Objects.toString(System.getenv("ZEVS_TEST_DB_PASSWORD"), "");
        } else {
            db = new PostgreSQLContainer<>("postgres:17-alpine");
            db.start();
            url = db.getJdbcUrl(); user = db.getUsername(); password = db.getPassword();
        }
        Flyway.configure()
                .dataSource(url, user, password)
                .load()
                .migrate();
    }

    @BeforeEach
    void createFixtures() throws SQLException {
        connection = DriverManager.getConnection(
                url, user, password);
        connection.setAutoCommit(false);

        executeUpdate("""
                INSERT INTO rooms (id, number, category, capacity, price_per_night)
                VALUES (1, '101', 'STANDARD', 2, 3500)
                """);
        executeUpdate("""
                INSERT INTO guests (id, full_name, phone)
                VALUES (1, 'Test guest', '000')
                """);
    }

    @AfterEach
    void rollback() throws SQLException {
        if (connection != null) {
            try {
                connection.rollback();
            } finally {
                connection.close();
            }
        }
    }

    @Test
    void migrationsCreateRequiredTables() throws SQLException {
        try (Statement sql = connection.createStatement();
             ResultSet rows = sql.executeQuery("""
                     SELECT count(*)
                     FROM information_schema.tables
                     WHERE table_schema = 'public'
                       AND table_name IN ('employees', 'rooms', 'guests', 'bookings')
                     """)) {
            assertTrue(rows.next());
            assertEquals(4, rows.getInt(1));
        }
    }

    @Test
    void bookingTotalMustMatchNights() throws SQLException {
        assertEquals(1, insertBooking(1, 1, "2027-11-10", "2027-11-12", 7000));
        assertConstraint("booking_total_matches_nights", () ->
                insertBooking(1, 1, "2027-11-12", "2027-11-14", 6999));
    }

    @Test
    void overlappingBookingsAreRejected() throws SQLException {
        insertBooking(1, 1, "2027-11-10", "2027-11-12", 7000);

        assertConstraint("no_overlapping_bookings", () ->
                insertBooking(1, 1, "2027-11-11", "2027-11-13", 7000));
    }

    @Test
    void adjacentBookingsAreAllowed() throws SQLException {
        assertEquals(1, insertBooking(1, 1, "2027-11-10", "2027-11-12", 7000));
        assertEquals(1, insertBooking(1, 1, "2027-11-12", "2027-11-14", 7000));
    }

    @Test
    void cancelledBookingCanBeOverlapped() throws SQLException {
        insertBooking(1, 1, "2027-11-10", "2027-11-12", 7000);
        assertEquals(1, executeUpdate("UPDATE bookings SET status = 'CANCELLED' WHERE room_id = 1"));
        assertEquals(1, insertBooking(1, 1, "2027-11-11", "2027-11-13", 7000));
    }

    @Test
    void sameDayCheckoutIsRejected() {
        PSQLException error = assertThrows(PSQLException.class, () ->
                insertBooking(1, 1, "2027-11-10", "2027-11-10", 3500));
        assertEquals("23514", error.getSQLState());
    }

    @Test
    void checkoutBeforeCheckinIsRejected() {
        PSQLException error = assertThrows(PSQLException.class, () ->
                insertBooking(1, 1, "2027-11-12", "2027-11-10", 7000));
        assertEquals("23514", error.getSQLState());
    }

    @Test
    void duplicateRoomNumberIsRejected() {
        assertConstraint("rooms_number_key", () -> executeUpdate("""
                INSERT INTO rooms (id, number, category, capacity, price_per_night)
                VALUES (2, '101', 'STANDARD', 2, 3500)
                """));
    }

    @Test
    void zeroRoomCapacityIsRejected() {
        assertConstraint("rooms_capacity_check", () ->
                executeUpdate("UPDATE rooms SET capacity = 0 WHERE id = 1"));
    }

    @Test
    void zeroRoomPriceIsRejected() {
        assertConstraint("rooms_price_per_night_check", () ->
                executeUpdate("UPDATE rooms SET price_per_night = 0 WHERE id = 1"));
    }

    @Test
    void bookingRequiresExistingRoom() {
        assertConstraint("bookings_room_id_fkey", () ->
                insertBooking(999, 1, "2027-11-10", "2027-11-12", 7000));
    }

    @Test
    void bookingRequiresExistingGuest() {
        assertConstraint("bookings_guest_id_fkey", () ->
                insertBooking(1, 999, "2027-11-10", "2027-11-12", 7000));
    }

    @Test
    void newBookingStartsPending() throws SQLException {
        insertBooking(1, 1, "2027-11-10", "2027-11-12", 7000);

        try (Statement sql = connection.createStatement();
             ResultSet rows = sql.executeQuery("SELECT status FROM bookings WHERE room_id = 1")) {
            assertTrue(rows.next());
            assertEquals("PENDING", rows.getString("status"));
        }
    }

    @Test
    void unknownBookingStatusIsRejected() throws SQLException {
        insertBooking(1, 1, "2027-11-10", "2027-11-12", 7000);

        assertConstraint("bookings_status_check", () ->
                executeUpdate("UPDATE bookings SET status = 'UNKNOWN' WHERE room_id = 1"));
    }

    @Test
    void bookedRoomCannotBeDeleted() throws SQLException {
        insertBooking(1, 1, "2027-11-10", "2027-11-12", 7000);

        assertConstraint("bookings_room_id_fkey", () ->
                executeUpdate("DELETE FROM rooms WHERE id = 1"));
    }

    @Test
    void unknownEmployeeRoleIsRejected() {
        assertConstraint("employees_role_check", () -> executeUpdate("""
                INSERT INTO employees (username, password_hash, role)
                VALUES ('test_employee', 'synthetic-hash', 'UNKNOWN')
                """));
    }

    @Test
    void duplicateEmployeeUsernameIsRejected() throws SQLException {
        executeUpdate("""
                INSERT INTO employees (username, password_hash, role)
                VALUES ('test_employee', 'synthetic-hash', 'ADMIN')
                """);

        assertConstraint("employees_username_key", () -> executeUpdate("""
                INSERT INTO employees (username, password_hash, role)
                VALUES ('test_employee', 'synthetic-hash', 'RECEPTIONIST')
                """));
    }

    @Test
    void blockedRoomCannotBeBooked() throws SQLException {
        createBlock();
        assertConstraint("no_booking_block_overlap", () ->
                insertBooking(1, 1, "2027-11-11", "2027-11-13", 7000));
    }

    @Test
    void bookedRoomCannotBeBlocked() throws SQLException {
        insertBooking(1, 1, "2027-11-11", "2027-11-13", 7000);
        assertConstraint("no_booking_block_overlap", this::createBlock);
    }

    @Test
    void blockAllowsAdjacentReservation() throws SQLException {
        createBlock();
        assertEquals(1, insertBooking(1, 1, "2027-11-12", "2027-11-14", 7000));
    }

    private void createBlock() throws SQLException {
        executeUpdate("INSERT INTO employees(id, username, password_hash, role) VALUES (10, 'block-admin', 'synthetic-hash', 'ADMIN')");
        executeUpdate("INSERT INTO room_blocks(room_id, created_by, check_in, check_out, reason) VALUES (1, 10, '2027-11-10', '2027-11-12', 'Maintenance')");
    }

    private int insertBooking(int roomId, int guestId, String checkIn, String checkOut, int total)
            throws SQLException {
        try (PreparedStatement sql = connection.prepareStatement("""
                INSERT INTO bookings (room_id, guest_id, check_in, check_out, nightly_rate, total_amount)
                VALUES (?, ?, ?, ?, 3500, ?)
                """)) {
            sql.setInt(1, roomId);
            sql.setInt(2, guestId);
            sql.setObject(3, LocalDate.parse(checkIn));
            sql.setObject(4, LocalDate.parse(checkOut));
            sql.setInt(5, total);
            return sql.executeUpdate();
        }
    }

    private int executeUpdate(String query) throws SQLException {
        try (Statement sql = connection.createStatement()) {
            return sql.executeUpdate(query);
        }
    }

    private void assertConstraint(String constraintName, Executable operation) {
        PSQLException error = assertThrows(PSQLException.class, operation);
        assertEquals(constraintName, error.getServerErrorMessage().getConstraint());
    }
}
