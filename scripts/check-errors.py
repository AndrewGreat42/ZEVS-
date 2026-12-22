"""Проверка ошибок интерфейса после npm run build. Ответы API заменяются тестовыми."""
import os, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

dist = Path(__file__).resolve().parents[1] / "frontend/dist"
origin = "http://localhost:5199"
stalled = []
responses = {
    "auth/me": {"username": "test", "roles": [{"authority": "ROLE_ADMIN"}]},
    "auth/csrf": {"headerName": "X-CSRF-TOKEN", "token": "example"},
    "rooms": [], "guests": [], "bookings": [],
    "dashboard": {"arrivals": 0, "departures": 0, "activeRooms": 0, "occupiedRooms": 0},
}


def handle(route):
    path = route.request.url.split("?")[0].removeprefix(origin + "/")
    if not path.startswith("api/v1/"):
        route.fulfill(path=dist / (path or "index.html"))
        return
    key = path.removeprefix("api/v1/")
    result = responses.get(key) if route.request.method == "GET" else responses["write"]
    if result == "offline":
        route.abort()
    elif result == "timeout":
        stalled.append(route)
        return
    elif result == "bad":
        route.fulfill(content_type="application/json", body="{")
    elif isinstance(result, int):
        route.fulfill(status=result, body="")
    else:
        route.fulfill(content_type="application/json",body=json.dumps(result))


def click(name):
    page.get_by_role("button", name=name, exact=True).click()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page(locale="ru-RU")
    page.set_default_timeout(5000)
    page.route("**/*", handle)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(origin + "/")
    click("Гости")
    click("Добавить гостя")
    name = page.locator("[name=fullName]")
    name.fill("Тестов Иван Сергеевич")
    page.locator("[name=phone]").fill("80001234567")
    for result, message in [(400, "Проверьте поля"), (403, "Нет доступа"), (404, "Запись не найдена"),
                            (409, "Данные изменились"), (422, "Проверьте введённые"),
                            (429, "Слишком много"), (500, "Ошибка сервера"), ("bad", "некорректные данные"),
                            ("offline", "Нет связи"), ("timeout", "не ответил за 15 секунд")]:
        responses["write"] = result
        click("Сохранить")
        expect(page.locator("dialog [role=alert]")).to_contain_text(message, timeout=22000)
        expect(name).to_have_value("Тестов Иван Сергеевич")
        if result == "timeout":
            stalled.pop().abort()
        print("OK", result)
    responses["write"] = {"id": 1}
    responses["guests"] = 503
    click("Сохранить")
    expect(page.locator("[role=alert]")).to_contain_text("Операция выполнена")
    responses["guests"] = []
    click("Повторить")
    expect(page.locator("[role=alert]")).to_have_count(0)
    print("OK saved but refresh failed")
    responses["guests"] = 401
    click("Обновить данные")
    expect(page.locator("[role=alert]")).to_contain_text("Сеанс завершён")
    page.locator("[name=username]").fill("example")
    page.locator("[name=password]").fill("example")
    responses["write"] = 401
    click("Войти")
    expect(page.locator("[role=alert]")).to_contain_text("Неверный логин")
    print("OK session expiry + invalid credentials")
    assert not errors, errors
    browser.close()
