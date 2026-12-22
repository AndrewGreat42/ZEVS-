"""Exercise the demo over HTTP. Run only against a database with synthetic data."""

import http.cookiejar
import json
import os
import secrets
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPCookieProcessor, Request, build_opener


BASE = os.environ.get("ZEVS_SMOKE_BASE", "http://localhost:5173").rstrip("/") + "/api/v1"


def client():
    return build_opener(HTTPCookieProcessor(http.cookiejar.CookieJar()))


def call(session, path, expected, data=None, method=None):
    headers = {}
    if data is not None:
        csrf = call(session, "/auth/csrf", 200)
        headers[csrf["headerName"]] = csrf["token"]
        is_login = path == "/auth/login"
        headers["Content-Type"] = "application/x-www-form-urlencoded" if is_login else "application/json"
        data = (urlencode(data) if is_login else json.dumps(data)).encode()
    request = Request(BASE + path, data, headers, method=method)
    try:
        response = session.open(request, timeout=10)
    except HTTPError as error:
        response = error
    with response:
        body = response.read()
        allowed = expected if isinstance(expected, tuple) else (expected,)
        assert response.code in allowed, (path, response.code, body)
        print(response.code, path)
        payload = json.loads(body) if body and response.headers.get_content_type() == "application/json" else None
        return (response.code, payload) if isinstance(expected, tuple) else payload


def sign_in(session, name, password):
    call(session, "/auth/login", 204, {"username": name, "password": password})


def main():
    admin, desk, second_desk = client(), client(), client()
    admin_password = os.environ["ZEVS_DEMO_ADMIN_PASSWORD"]
    desk_password = os.environ["ZEVS_DEMO_DESK_PASSWORD"]
    call(desk, "/guests", 401)
    call(desk, "/auth/login", 401, {"username": "demo-desk", "password": desk_password + "-wrong"})
    sign_in(admin, "demo-admin", admin_password)
    sign_in(desk, "demo-desk", desk_password)
    sign_in(second_desk, "demo-desk", desk_password)

    suffix = secrets.token_hex(4)
    room = dict(number="QA-" + suffix, category="STANDARD", capacity=2, pricePerNight=3500)
    call(desk, "/rooms", 403, room)
    room_id = call(admin, "/rooms", 201, room)["id"]
    room_path = f"/rooms/{room_id}"
    call(admin, "/rooms", 409, room)
    call(desk, room_path, 403, room, method="PUT")
    assert call(admin, room_path, 200)["pricePerNight"] == 3500
    assert any(row["id"] == room_id for row in call(desk, "/rooms?category=STANDARD", 200))

    guest = dict(fullName="Тестовый гость " + suffix, phone="0000000000")
    guest_id = call(desk, "/guests", 201, guest)["id"]
    guest_path = f"/guests/{guest_id}"
    guest["email"] = "test@example.invalid"
    call(desk, guest_path, 200, guest, method="PUT")
    assert call(desk, guest_path, 200)["email"] == guest["email"]
    assert [row["id"] for row in call(desk, f"/guests?query={suffix}", 200)] == [guest_id]

    dates = dict(checkIn="2027-01-10", checkOut="2027-01-12")
    available = "/rooms/available?" + urlencode(dates)
    assert any(row["id"] == room_id for row in call(desk, available, 200))
    data = dict(roomId=room_id, guestId=guest_id, **dates)
    call(desk, "/bookings", 400, {**data, "checkOut": dates["checkIn"]})

    # Two independent sessions request the same room and dates concurrently.
    with ThreadPoolExecutor(max_workers=2) as pool:
        requests = [pool.submit(call, session, "/bookings", (201, 409), data)
                    for session in (desk, second_desk)]
        results = dict(request.result() for request in requests)
    assert set(results) == {201, 409}
    assert results[409]["code"] == "ROOM_NOT_AVAILABLE"
    booking = results[201]
    assert booking["totalAmount"] == 7000
    booking_path = f"/bookings/{booking['id']}"
    assert all(row["id"] != room_id for row in call(desk, available, 200))

    adjacent = {**data, "checkIn": "2027-01-12", "checkOut": "2027-01-13"}
    adjacent_id = call(desk, "/bookings", 201, adjacent)["id"]
    call(desk, booking_path, 409, adjacent, method="PUT")
    call(desk, f"/bookings/{adjacent_id}/cancel", 204, {})
    call(admin, room_path, 200, {**room, "pricePerNight": 4000}, method="PUT")
    moved = call(desk, booking_path, 200, adjacent, method="PUT")
    assert moved["totalAmount"] == 3500
    assert any(row["id"] == room_id for row in call(desk, available, 200))
    assert any(row["id"] == booking["id"] for row in call(desk,
        "/bookings?status=PENDING&checkIn=2027-01-12&checkOut=2027-01-13", 200))

    call(desk, booking_path + "/check-in", 409, {})
    call(desk, booking_path + "/confirm", 204, {})
    today = datetime.now(timezone(timedelta(hours=3))).date()
    for offset in (1, -1):
        start = today + timedelta(days=offset)
        period = dict(roomId=room_id, checkIn=start.isoformat(), checkOut=(start + timedelta(days=1)).isoformat())
        call(desk, booking_path, 200, period, method="PUT")
        call(desk, booking_path + "/check-in", 409, {})
        assert call(desk, booking_path, 200)["status"] == "CONFIRMED"

    current = dict(roomId=room_id, checkIn=today.isoformat(), checkOut=(today + timedelta(days=1)).isoformat())
    call(desk, booking_path, 200, current, method="PUT")
    for action in ["check-in", "check-out"]:
        call(desk, f"{booking_path}/{action}", 204, {})
    assert call(desk, booking_path, 200)["status"] == "CHECKED_OUT"
    call(desk, booking_path, 409, data, method="PUT")
    overview = call(desk, f"/dashboard?date={today}", 200)
    assert overview["occupiedRooms"] >= 1 and overview["arrivals"] >= 1
    call(admin, room_path, 200, {**room, "active": False}, method="PUT")
    assert all(row["id"] != room_id for row in call(desk, available, 200))
    call(desk, "/bookings", 404, data)
    call(desk, "/auth/logout", 204, {})
    call(desk, "/guests", 401)


if __name__ == "__main__":
    main()
