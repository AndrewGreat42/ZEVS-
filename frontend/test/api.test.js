import test from "node:test";
import assert from "node:assert/strict";
import { api, get, post, query, remove, restoreSession, ApiError } from "../src/api.js";

test("query keeps relevant parameters and encodes values", () => {
  assert.equal(query("/rooms",{capacity:2,checkIn:"2027-01-01",category:"Стандарт",unused:""}),
    "/rooms?capacity=2&checkIn=2027-01-01&category=%D0%A1%D1%82%D0%B0%D0%BD%D0%B4%D0%B0%D1%80%D1%82");
});
test("login uses CSRF and protected requests use the access token", async () => {
  const calls = [];
  const original = global.fetch;
  global.fetch = async (url, opts) => {
    calls.push({url,opts});
    if (url.endsWith("/auth/csrf")) return Response.json({headerName:"X-CSRF-TOKEN",token:"test-token"});
    if (url.endsWith("/auth/login")) return Response.json({accessToken:"access"});
    return new Response(null,{status:204});
  };
  try {
    await post("/auth/login",{username:"guest@example.com",password:"secret"});
    assert.equal(calls[0].url,"/api/v1/auth/csrf");
    assert.equal(calls[1].opts.headers["X-CSRF-TOKEN"],"test-token");
    assert.equal(calls[1].opts.credentials,"same-origin");
    assert.equal(calls[1].opts.method,"POST");
    assert.equal(calls[1].opts.headers["Content-Type"],"application/json");
    assert.equal(JSON.parse(calls[1].opts.body).username,"guest@example.com");
    await post("/bookings",{roomId:1,checkIn:"2027-01-01",checkOut:"2027-01-02"});
    assert.equal(calls[2].opts.headers.Authorization,"Bearer access");
    assert.equal(calls[2].opts.headers["X-CSRF-TOKEN"],undefined);
    assert.equal(JSON.parse(calls[2].opts.body).roomId,1);
    await remove("/admin/rooms/1/blocks/2");
    assert.equal(calls[3].opts.method,"DELETE");
    await post("/auth/logout");
    await get("/rooms");
    assert.equal(calls.at(-1).opts.headers.Authorization,undefined);
  } finally { global.fetch = original; }
});
test("API conflicts and unauthenticated responses preserve HTTP status", async () => {
  const original = global.fetch;
  try {
    global.fetch = async () => Response.json({code:"ROOM_NOT_AVAILABLE",message:"Room is unavailable for these dates"},{status:409});
    await assert.rejects(get("/rooms"), error => error instanceof ApiError && error.status === 409 && error.message.includes("недоступен"));
    global.fetch = async (url) => url.endsWith("/auth/csrf")
      ? Response.json({headerName:"X-CSRF-TOKEN",token:"test-token"})
      : new Response(null,{status:401});
    await assert.rejects(api("/auth/me"),error=>error.status===401);
  } finally {global.fetch=original;}
});

test("session restores from the cookie and concurrent requests share one access renewal", async () => {
  const calls = [];
  const original = global.fetch;
  let refreshCount = 0;
  let accessExpired = false;
  global.fetch = async (url, opts) => {
    calls.push({url, opts});
    if (url.endsWith("/auth/csrf")) return Response.json({headerName:"X-CSRF-TOKEN",token:"test-token"});
    if (url.endsWith("/auth/refresh")) {
      refreshCount += 1;
      return Response.json({accessToken:"access-" + refreshCount});
    }
    const expectedToken = accessExpired ? "Bearer access-2" : "Bearer access-1";
    return opts.headers.Authorization === expectedToken
      ? Response.json({ok:true}) : new Response(null,{status:401});
  };
  try {
    assert.deepEqual(await restoreSession(), {ok:true});
    assert.equal(calls[2].opts.headers.Authorization, "Bearer access-1");
    accessExpired = true;
    calls.length = 0;
    const results = await Promise.all([get("/auth/me"), get("/rooms")]);
    assert.deepEqual(results, [{ok:true}, {ok:true}]);
    const refreshCalls = calls.filter(({url}) => url.endsWith("/auth/refresh"));
    assert.equal(refreshCalls.length, 1);
    assert.equal(refreshCalls[0].opts.method, "POST");
    assert.equal(refreshCalls[0].opts.headers.Authorization, undefined);
    assert.equal(refreshCalls[0].opts.headers["X-CSRF-TOKEN"], "test-token");
    assert.equal(calls.filter(({url}) => url.endsWith("/auth/me")).length, 2);
    assert.equal(calls.filter(({url}) => url.endsWith("/rooms")).length, 2);
    assert.equal(calls.at(-1).opts.headers.Authorization, "Bearer access-2");
  } finally { global.fetch = original; }
});
