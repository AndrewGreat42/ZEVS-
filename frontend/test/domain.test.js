import test from "node:test";
import assert from "node:assert/strict";
import { availability, canChange, datePlus, matches, nights, overlaps, phoneDigits, roleOf, validDates } from "../src/domain.js";

test("roles match backend authorities", () => {
  for (const role of ["CUSTOMER","RECEPTIONIST","ADMIN"]) assert.equal(roleOf({roles:[{authority:"ROLE_"+role}]}),role);
  assert.equal(roleOf({roles:[{authority:"ROLE_UNKNOWN"}]}),undefined);
});
test("date range is half-open and handles month and year boundaries", () => {
  assert.equal(datePlus("2026-12-31",1),"2027-01-01");
  assert.equal(nights("2027-01-01","2027-01-04"),3);
  assert.equal(validDates("2027-01-01","2027-01-01"),false);
  assert.equal(overlaps({checkIn:"2027-01-01",checkOut:"2027-01-03"},"2027-01-03","2027-01-05"),false);
  assert.equal(overlaps({checkIn:"2027-01-01",checkOut:"2027-01-03"},"2027-01-02","2027-01-05"),true);
});
test("availability subtracts booked and blocked rooms", () => {
  assert.deepEqual(availability({activeRooms:10,occupiedRooms:4,blockedRooms:2}),{total:10,occupied:4,blocked:2,free:4,percent:40});
  assert.equal(availability({activeRooms:0,occupiedRooms:0,blockedRooms:0}).percent,0);
});
test("only pending and confirmed bookings can be cancelled or moved", () => {
  assert.equal(canChange({status:"PENDING"}),true);
  assert.equal(canChange({status:"CONFIRMED"}),true);
  assert.equal(canChange({status:"CHECKED_IN"}),false);
  assert.equal(canChange({status:"CANCELLED"}),false);
});

test("guest search ignores case and matches phone numbers", () => {
  assert.equal(matches("иван", "Иванова Анна", "+79001234567"), true);
  assert.equal(matches("4567", "Иванова Анна", "+79001234567"), true);
  assert.equal(matches("Петров", "Иванова Анна", "+79001234567"), false);
});

test("phone input accepts Russian numbers and preserves leading zeros", () => {
  assert.equal(phoneDigits("+7 (900) 123-45-67"), "9001234567");
  assert.equal(phoneDigits("8 900 123 45 67"), "9001234567");
  assert.equal(phoneDigits("0123456789"), "0123456789");
  assert.equal(phoneDigits(null), "");
  for (const value of ["+19001234567", "+790012345678", "90012a4567"]) {
    assert.equal(phoneDigits(value), null);
  }
});
