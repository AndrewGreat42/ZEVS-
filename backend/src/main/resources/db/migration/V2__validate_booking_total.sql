ALTER TABLE bookings
    ADD CONSTRAINT booking_total_matches_nights
    CHECK (total_amount = (check_out - check_in) * nightly_rate);