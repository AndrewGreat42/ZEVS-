CREATE TABLE customer_accounts (
    id BIGSERIAL PRIMARY KEY,
    email VARCHAR(160) NOT NULL UNIQUE CHECK (email = lower(email)),
    password_hash VARCHAR(255) NOT NULL,
    guest_id BIGINT NOT NULL UNIQUE REFERENCES guests(id) ON DELETE RESTRICT,
    active BOOLEAN NOT NULL DEFAULT TRUE
);

-- Existing room records are preserved; future writes cannot exceed three beds.
ALTER TABLE rooms ADD CONSTRAINT rooms_max_capacity CHECK (capacity <= 3) NOT VALID;

CREATE TABLE room_blocks (
    id BIGSERIAL PRIMARY KEY,
    room_id BIGINT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
    created_by BIGINT NOT NULL REFERENCES employees(id) ON DELETE RESTRICT,
    check_in DATE NOT NULL,
    check_out DATE NOT NULL,
    reason VARCHAR(500) NOT NULL CHECK (length(trim(reason)) > 0),
    CONSTRAINT valid_block_dates CHECK (check_out > check_in),
    CONSTRAINT no_overlapping_blocks EXCLUDE USING gist (
        room_id WITH =, daterange(check_in, check_out, '[)') WITH &&
    )
);

-- Serialize booking/block writes on the room and enforce the cross-table
-- calendar invariant even when another integration writes SQL directly.
CREATE FUNCTION verify_room_calendar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_TABLE_NAME = 'bookings' THEN
        IF NEW.status = 'CANCELLED' THEN RETURN NEW; END IF;
        PERFORM id FROM rooms WHERE id = NEW.room_id FOR UPDATE;
        IF EXISTS (SELECT 1 FROM room_blocks b WHERE b.room_id = NEW.room_id
                   AND b.check_in < NEW.check_out AND b.check_out > NEW.check_in) THEN
            RAISE EXCEPTION 'Room is blocked for these dates' USING ERRCODE = '23P01',
                CONSTRAINT = 'no_booking_block_overlap';
        END IF;
    ELSE
        PERFORM id FROM rooms WHERE id = NEW.room_id FOR UPDATE;
        IF EXISTS (SELECT 1 FROM bookings b WHERE b.room_id = NEW.room_id
                   AND b.status <> 'CANCELLED'
                   AND b.check_in < NEW.check_out AND b.check_out > NEW.check_in) THEN
            RAISE EXCEPTION 'Room is booked for these dates' USING ERRCODE = '23P01',
                CONSTRAINT = 'no_booking_block_overlap';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER bookings_calendar_guard
BEFORE INSERT OR UPDATE OF room_id, check_in, check_out, status ON bookings
FOR EACH ROW EXECUTE FUNCTION verify_room_calendar();

CREATE TRIGGER blocks_calendar_guard
BEFORE INSERT OR UPDATE OF room_id, check_in, check_out ON room_blocks
FOR EACH ROW EXECUTE FUNCTION verify_room_calendar();

