import { demo } from "./lib";

export async function api(path, body, method = "POST") {
  if (demo) return (await import("./demo")).offline(path, body, method);
  const options = { credentials: "same-origin", cache: "no-store" };
  if (body !== undefined || method === "DELETE") {
    const csrf = await api("/auth/csrf");
    options.method = method;
    options.headers = { [csrf.headerName]: csrf.token };
    if (body !== undefined) {
      const form = body instanceof URLSearchParams;
      options.headers["Content-Type"] = form ? "application/x-www-form-urlencoded" : "application/json";
      options.body = form ? body : JSON.stringify(body);
    }
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const uncertain =
    options.method && !path.startsWith("/auth/") ? " Перед повтором проверьте, сохранились ли данные." : "";
  try {
    const response = await fetch("/api/v1" + path, { ...options, signal: controller.signal });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      const fallback = {
        400: "Проверьте поля формы",
        401: path === "/auth/login" ? "Неверный логин или пароль." : "Сеанс завершён. Войдите снова.",
        403: "Нет доступа к операции. Проверьте роль или войдите снова.",
        404: "Запись не найдена",
        409: "Данные изменились. Обновите список.",
        422: "Проверьте введённые данные.",
        429: "Слишком много запросов. Повторите чуть позже.",
      };
      const error = new Error(
        response.status >= 500
          ? "Ошибка сервера. Обновите данные." + uncertain
          : payload.message || fallback[response.status] || "Не удалось выполнить запрос.",
      );
      error.status = response.status;
      throw error;
    }
    if (response.status === 204) {
      if (!options.method || ["/guests", "/rooms", "/bookings"].includes(path)) throw new SyntaxError();
      return;
    }
    if (!response.headers.get("content-type")?.includes("application/json")) {
      throw new Error("Вместо данных сервер вернул страницу. Проверьте подключение API." + uncertain);
    }
    const data = await response.json();
    if (
      !data ||
      typeof data !== "object" ||
      (path === "/auth/csrf" && (!data.token || !data.headerName)) ||
      (path === "/auth/me" && (!Array.isArray(data.roles) || !data.username)) ||
      (path.startsWith("/dashboard?") && !Number.isInteger(data.activeRooms)) ||
      (options.method === "POST" && ["/rooms", "/guests", "/bookings"].includes(path) && !data.id) ||
      (!options.method &&
        /^\/(rooms|guests|bookings)(\?|$|\/available|\/\d+\/events)/.test(path) &&
        !Array.isArray(data))
    ) {
      throw new SyntaxError();
    }
    return data;
  } catch (err) {
    if (controller.signal.aborted) throw new Error("Сервер не ответил за 15 секунд." + uncertain);
    if (err instanceof SyntaxError)
      throw new Error("Сервер прислал некорректные данные. Обновите страницу." + uncertain);
    if (err instanceof TypeError) throw new Error("Нет связи с сервером. Проверьте подключение." + uncertain);
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
