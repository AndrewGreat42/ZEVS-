"""TC-01–TC-23. Run only against a new, disposable demo database with seeded staff."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
import os
import runpy

if not os.environ.get("ZEVS_SMOKE_BASE") or not __debug__:
    raise SystemExit("Set ZEVS_SMOKE_BASE to an isolated demo server and use Python without -O")
http = runpy.run_path(str(Path(__file__).with_name("demo-smoke.py")))
call, client, sign_in = (http[k] for k in ("call", "client", "sign_in"))
results = {}

def passed(number, result):
    results[number] = result

def run():
    admin, desk, second, anonymous = [client() for _ in range(4)]
    admin_pass = os.environ["ZEVS_DEMO_ADMIN_PASSWORD"]
    desk_pass = os.environ["ZEVS_DEMO_DESK_PASSWORD"]
    assert not call(anonymous, "/guests", 401)
    passed(22, "Без сеанса список гостей недоступен, HTTP 401")
    sign_in(admin, "demo-admin", admin_pass)
    sign_in(desk, "demo-desk", desk_pass)
    sign_in(second, "demo-desk", desk_pass)
    call(anonymous, "/auth/login", 401, {"username": "demo-desk", "password": "wrong"})
    passed(1, "Успешный вход 204, неверный пароль 401")
    if any(call(admin, "/" + name, 200) for name in ("rooms", "guests", "bookings")):
        raise SystemExit("Нужна пустая учебная база. Проверка остановлена до записи.")
    room = dict(number="101", category="STANDARD", capacity=2, pricePerNight=3500)
    call(desk, "/rooms", 403, room)
    one = call(admin, "/rooms", 201, room)["id"]
    url = "/rooms/" + str(one)
    call(desk, url, 403, room, "PUT")
    passed(2, "Стойка получила 403 при создании и изменении номера")
    call(admin, url, 200, dict(room, pricePerNight=3600), "PUT")
    assert call(admin, url, 200)["pricePerNight"] == 3600
    call(admin, "/rooms", 409, room)
    call(admin, url, 200, room, "PUT")
    passed(4, "Изменён тариф № 101, дубликат отклонён с кодом 409")
    two = call(admin, "/rooms", 201, dict(room, number="102", category="LUXE", pricePerNight=5000))["id"]
    assert [r["id"] for r in call(desk, "/rooms?category=STANDARD", 200)] == [one]
    passed(3, "Фильтр STANDARD оставил только № 101")
    guest = call(desk, "/guests", 201, dict(fullName="Учебный Гость", phone="+70000000112"))["id"]
    assert guest > 0 and call(desk, f"/guests/{guest}", 200)["email"] is None
    passed(5, "Карточка без email сохранена с уникальным ID")
    assert [g["id"] for g in call(desk, "/guests?query=112", 200)] == [guest]
    passed(6, "Гость найден по окончанию телефона 112")

    def data(start, end, rid=one):
        return dict(roomId=rid, guestId=guest, checkIn=f"2027-01-{start:02}", checkOut=f"2027-01-{end:02}")

    def available(start, end):
        query = f"/rooms/available?checkIn=2027-01-{start:02}&checkOut=2027-01-{end:02}"
        return {r["id"] for r in call(desk, query, 200)}

    def bookings():
        return call(desk, "/bookings", 200)

    def create(start, end, rid=one):
        return call(desk, "/bookings", 201, data(start, end, rid))["id"]

    first = create(10, 12)
    path = f"/bookings/{first}"
    assert call(desk, path, 200)["status"] == "PENDING"
    passed(8, "№ 101 на 10–12 января 2027 года, статус PENDING")
    call(desk, "/bookings", 409, data(11, 13))
    assert len(bookings()) == 1
    passed(9, "11–13 января отклонено с кодом 409, одна запись")
    assert one not in available(11, 13) and one in available(12, 14)
    passed(15, "11–13 занято, с 12 января номер свободен")
    assert call(desk, "/dashboard?date=2027-01-10", 200) == dict(
        activeRooms=2, occupiedRooms=1, arrivals=1, departures=0)
    passed(16, "Сводка за 10 января совпала с планом. Активны 2, занят 1, заезд 1, выездов 0")
    call(admin, url, 200, dict(room, pricePerNight=3900), "PUT")
    assert call(desk, path, 200)["totalAmount"] == 7000
    passed(17, "После изменения цены с 3 500 до 3 900 ₽ сумма за две ночи осталась 7 000 ₽")
    call(desk, "/bookings", 400, data(13, 13))
    assert len(bookings()) == 1
    passed(20, "Одинаковые даты отклонены с кодом 400 без записи")
    call(desk, path + "/check-in", 409, {})
    assert call(desk, path, 200)["status"] == "PENDING"
    passed(21, "Заселение до подтверждения отклонено с кодом 409, сохранён PENDING")
    other = create(14, 16)
    assert call(desk, path, 200, data(11, 13), "PUT")["totalAmount"] == 7000
    call(desk, path, 409, data(14, 16), "PUT")
    b = call(second, path, 200)
    assert (b["checkIn"], b["checkOut"]) == ("2027-01-11", "2027-01-13")
    passed(10, "Перенос на 11–13 сохранён. Конфликт 14–16 дал 409, даты не изменились")

    def advance(idx, action, status):
        p = f"/bookings/{idx}"
        call(desk, p + "/" + action, 204, {})
        assert call(second, p, 200)["status"] == status

    advance(first, "confirm", "CONFIRMED")
    passed(12, "После подтверждения статус CONFIRMED")
    advance(other, "confirm", "CONFIRMED")
    create(11, 13, two)
    outside = create(20, 21)
    advance(outside, "confirm", "CONFIRMED")
    matches = call(desk, "/bookings?status=CONFIRMED&checkIn=2027-01-11&checkOut=2027-01-16", 200)
    assert len(matches) == 2 and {b["id"] for b in matches} == {first, other}
    passed(7, "За период получены ровно две подтверждённые записи")
    advance(other, "cancel", "CANCELLED")
    create(14, 16)
    passed(11, "Подтверждённая бронь отменена, повторное бронирование дало 201")
    advance(first, "check-in", "CHECKED_IN")
    passed(13, "Другой сеанс видит статус CHECKED_IN")
    advance(first, "check-out", "CHECKED_OUT")
    passed(14, "Другой сеанс видит статус CHECKED_OUT")
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda session: call(session, "/bookings", (201, 409), data(25, 26)), [desk, second]))
    assert sorted(r[0] for r in responses) == [201, 409]
    assert len([b for b in bookings() if b["roomId"] == one and b["checkIn"] == "2027-01-25"]) == 1
    passed(19, "Две параллельные заявки дали 201 и 409. Повторное чтение показало одну запись")
    off = call(admin, "/rooms", 201, dict(room, number="103", active=False))["id"]
    before = bookings()
    assert off not in available(10, 12)
    call(desk, "/bookings", 404, data(10, 12, off))
    assert before == bookings()
    passed(23, "Неактивный № 103 скрыт. Сервер вернул 404, записи нет")
    call(desk, "/auth/logout", 204, {})
    call(desk, "/guests", 401)
    passed(18, "Выход 204, защищённый запрос после него 401")

if __name__ == "__main__":
    with redirect_stdout(StringIO()):
        run()
    assert set(results) == set(range(1, 24))
    for index, message in sorted(results.items()):
        print(f"TC-{index:02}  OK  {message}")
