package com.zevs.hotelcrm.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zevs.hotelcrm.service.TokenService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.condition.EnabledIf;
import org.testcontainers.DockerClientFactory;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;

import java.net.*;
import java.net.http.*;
import java.security.SecureRandom;
import java.time.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIf("databaseAvailable")
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT)
class CalendarApiTest {
    static PostgreSQLContainer<?> db;
    static boolean databaseAvailable(){
        return System.getenv("ZEVS_TEST_DB_URL")!=null||DockerClientFactory.instance().isDockerAvailable();
    }
    @AfterAll static void stopContainer(){if(db!=null)db.stop();}
    @DynamicPropertySource static void properties(DynamicPropertyRegistry r){
        if(System.getenv("ZEVS_TEST_DB_URL")!=null){
            r.add("spring.datasource.url",()->System.getenv("ZEVS_TEST_DB_URL"));
            r.add("spring.datasource.username",()->System.getenv("ZEVS_TEST_DB_USER"));
            r.add("spring.datasource.password",()->Objects.toString(System.getenv("ZEVS_TEST_DB_PASSWORD"),""));
        }else{
            db=new PostgreSQLContainer<>("postgres:17-alpine");db.start();
            r.add("spring.datasource.url",db::getJdbcUrl);
            r.add("spring.datasource.username",db::getUsername);
            r.add("spring.datasource.password",db::getPassword);
        }
        r.add("ZEVS_ADMIN_PASSWORD",()->"TestAdmin12345");
        byte[] jwtKey = new byte[32];
        new SecureRandom().nextBytes(jwtKey);
        r.add("zevs.jwt.secret", () -> Base64.getEncoder().encodeToString(jwtKey));
    }
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtEncoder jwtEncoder;
    @Autowired JwtDecoder jwtDecoder;
    final ObjectMapper json=new ObjectMapper();
    class Session {
        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient client=HttpClient.newBuilder().cookieHandler(cookies).build();
        String accessToken;
        HttpCookie cookie(String name) {
            return cookies.getCookieStore().getCookies().stream()
                    .filter(cookie -> cookie.getName().equals(name)).findFirst().orElseThrow();
        }
        void addCookie(HttpCookie cookie) {
            cookies.getCookieStore().add(URI.create("http://localhost:" + port), (HttpCookie) cookie.clone());
        }
        HttpResponse<String> send(String method,String path,String body,String contentType)throws Exception{
            var builder=HttpRequest.newBuilder(URI.create("http://localhost:"+port+"/api/v1"+path));
            boolean browserAuth = method.equals("POST")
                    && Set.of("/auth/login", "/auth/register", "/auth/refresh", "/auth/logout").contains(path);
            if (browserAuth) {
                var csrf = get("/auth/csrf", 200);
                builder.header(csrf.get("headerName").asText(),csrf.get("token").asText());
            } else if (accessToken != null && !path.equals("/auth/csrf")) {
                builder.header("Authorization", "Bearer " + accessToken);
            }
            if(contentType!=null)builder.header("Content-Type",contentType);
            return client.send(builder.method(method,body==null?HttpRequest.BodyPublishers.noBody():HttpRequest.BodyPublishers.ofString(body)).build(),HttpResponse.BodyHandlers.ofString());
        }
        JsonNode get(String path,int status)throws Exception{var response=send("GET",path,null,null);assertEquals(status,response.statusCode(),response.body());return read(response);}
        JsonNode write(String method,String path,String body,int status)throws Exception{
            var response=send(method,path,body,"application/json");assertEquals(status,response.statusCode(),response.body());return read(response);}
        void login(String username,String password)throws Exception{
            var response = send("POST", "/auth/login",
                    json.writeValueAsString(Map.of("username", username, "password", password)), "application/json");
            assertEquals(200, response.statusCode(), response.body());
            accessToken = read(response).get("accessToken").asText();
        }
    }
    JsonNode read(HttpResponse<String> response)throws Exception{return response.body().isEmpty()?json.nullNode():json.readTree(response.body());}

    @Test
    void bearerAccessExpiresAndRefreshCookieRotatesAndIsRevokedOnLogout() throws Exception {
        String email = "tokens-" + UUID.randomUUID() + "@example.com";
        String password = "Customer123";
        Session browser = new Session();
        browser.write("POST", "/auth/register",
                json.writeValueAsString(Map.of("email", email, "fullName", "Token Guest", "password", password)), 201);
        var failedLogin = browser.send("POST", "/auth/login",
                json.writeValueAsString(Map.of("username", email, "password", "incorrect")), "application/json");
        assertEquals(401, failedLogin.statusCode());
        assertTrue(failedLogin.headers().allValues("Set-Cookie").isEmpty());

        browser.login(email, password);
        browser.get("/auth/me", 200);
        var oldAccess = browser.accessToken;
        var oldRefresh = browser.cookie("zevs_refresh");
        var jwt = jwtDecoder.decode(oldAccess);
        assertEquals(email, jwt.getSubject());
        assertEquals("CUSTOMER", jwt.getClaimAsString("role"));
        assertEquals(Duration.ofMinutes(15), Duration.between(jwt.getIssuedAt(), jwt.getExpiresAt()));
        assertTrue(browser.cookies.getCookieStore().getCookies().stream()
                .noneMatch(cookie -> cookie.getName().equals("zevs_access")));
        assertTrue(oldRefresh.isHttpOnly());
        assertEquals("/api/v1/auth", oldRefresh.getPath());

        Instant past = Instant.now().minusSeconds(10);
        var expiredClaims = JwtClaimsSet.builder().issuer(TokenService.ISSUER).subject(email)
                .claim("role", "CUSTOMER").issuedAt(past.minusSeconds(900)).expiresAt(past).build();
        browser.accessToken = jwtEncoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), expiredClaims)).getTokenValue();
        browser.get("/auth/me", 401);
        var noCsrf = browser.client.send(HttpRequest.newBuilder(URI.create(
                        "http://localhost:" + port + "/api/v1/auth/refresh"))
                .POST(HttpRequest.BodyPublishers.noBody()).build(), HttpResponse.BodyHandlers.discarding());
        assertEquals(403, noCsrf.statusCode());
        var refreshed = browser.send("POST", "/auth/refresh", null, null);
        assertEquals(200, refreshed.statusCode());
        assertTrue(refreshed.headers().firstValue("Set-Cookie").orElseThrow().contains("SameSite=Strict"));
        browser.accessToken = read(refreshed).get("accessToken").asText();
        assertNotEquals(oldAccess, browser.accessToken);
        assertNotEquals(oldRefresh.getValue(), browser.cookie("zevs_refresh").getValue());
        browser.get("/auth/me", 200);

        Session replay = new Session();
        replay.addCookie(oldRefresh);
        assertEquals(401, replay.send("POST", "/auth/refresh", null, null).statusCode());
        replay.get("/auth/me", 401);

        Session oldSession = new Session();
        oldSession.addCookie(browser.cookie("zevs_refresh"));
        oldSession.accessToken = browser.accessToken;
        assertEquals(204, browser.send("POST", "/auth/logout", null, null).statusCode());
        assertEquals(401, oldSession.send("POST", "/auth/refresh", null, null).statusCode());
        oldSession.get("/auth/me", 200);
        browser.accessToken = null;
        browser.get("/auth/me", 401);

        browser.login(email, password);
        jdbc.update("UPDATE refresh_sessions SET expires_at = CURRENT_TIMESTAMP WHERE username = ?", email);
        assertEquals(401, browser.send("POST", "/auth/refresh", null, null).statusCode());
    }

    @Test void employeeListIncludesSavedPhotosForBothRoles() throws Exception {
        Session admin = new Session();
        admin.login("admin", "TestAdmin12345");
        admin.write("POST", "/admin/employees", json.writeValueAsString(Map.of(
                "username","photo-desk","password","PhotoDesk12345","role","RECEPTIONIST","displayName","Desk")), 201);
        Session desk = new Session();
        desk.login("photo-desk", "PhotoDesk12345");
        for (var session : java.util.List.of(admin, desk)) {
            var photo = new java.awt.image.BufferedImage(256, 256, java.awt.image.BufferedImage.TYPE_INT_RGB);
            if (session == desk) photo.getRaster().setSample(0, 0, 0, 255);
            var bytes = new java.io.ByteArrayOutputStream();
            javax.imageio.ImageIO.write(photo, "jpeg", bytes);
            String avatar = "data:image/jpeg;base64," + java.util.Base64.getEncoder().encodeToString(bytes.toByteArray());
            var profile = session.write("PUT", "/auth/me", json.writeValueAsString(Map.of(
                    "displayName","Employee","email","","phone","","avatar",avatar)), 200);
            var match = admin.get("/admin/employees",200).findValues("username");
            assertEquals(true, match.contains(profile.get("username")));
            for (var employee : admin.get("/admin/employees",200)) {
                if (employee.get("username").equals(profile.get("username")))
                    assertEquals(profile.get("avatar"), employee.get("avatar"));
            }
            session.write("PUT", "/auth/me", json.writeValueAsString(Map.of(
                    "displayName",profile.get("username").asText(),"email","","phone","","avatar","")), 200);
        }
    }

    @Test void threeRoleBookingAndBlockFlow()throws Exception{
        Session admin=new Session();admin.login("admin","TestAdmin12345");
        long room=admin.write("POST","/rooms","{\"number\":\"101\",\"category\":\"STANDARD\",\"capacity\":2,\"pricePerNight\":3500}",201).get("id").asLong();
        admin.write("POST","/admin/employees","{\"username\":\"desk-user\",\"password\":\"DeskPassword123\",\"role\":\"RECEPTIONIST\",\"displayName\":\"Desk\"}",201);
        Session first=new Session(),second=new Session(),desk=new Session();
        first.write("POST","/auth/register","{\"email\":\"first@example.com\",\"fullName\":\"First Guest\",\"password\":\"Customer123\"}",201);
        second.write("POST","/auth/register","{\"email\":\"second@example.com\",\"fullName\":\"Second Guest\",\"password\":\"Customer123\"}",201);
        first.login("first@example.com","Customer123");second.login("SECOND@example.com","Customer123");
        desk.login("desk-user","DeskPassword123");
        assertEquals("ROLE_CUSTOMER",first.get("/auth/me",200).get("roles").get(0).get("authority").asText());
        assertEquals(403,first.send("GET","/guests",null,null).statusCode());
        LocalDate today = LocalDate.now(ZoneId.of("Europe/Moscow"));
        LocalDate start=today.plusDays(1),end=start.plusDays(2);
        var pastDates = json.createObjectNode().put("roomId", room)
                .put("checkIn", today.minusDays(1).toString()).put("checkOut", today.toString());
        String past = pastDates.toString();
        assertEquals(400, first.send("POST", "/bookings", past, "application/json").statusCode());
        String dates="\"checkIn\":\""+start+"\",\"checkOut\":\""+end+"\"";
        String request="{\"roomId\":"+room+","+dates+"}";
        long id=first.write("POST","/bookings",request,201).get("id").asLong();
        long guestId = first.get("/bookings/" + id, 200).get("guestId").asLong();
        String staffPast = pastDates.put("guestId", guestId).toString();
        for (Session staff : List.of(desk, admin)) {
            assertEquals(400, staff.send("POST", "/bookings", staffPast, "application/json").statusCode());
            assertEquals(400, staff.send("PUT", "/bookings/" + id, past, "application/json").statusCode());
        }
        assertEquals(start.toString(), first.get("/bookings/" + id, 200).get("checkIn").asText());
        String sameDay = json.createObjectNode().put("roomId", room).put("guestId", guestId)
                .put("checkIn", today.toString()).put("checkOut", start.toString()).toString();
        long sameDayId = desk.write("POST", "/bookings", sameDay, 201).get("id").asLong();
        desk.write("POST", "/bookings/" + sameDayId + "/cancel", "{}", 204);
        assertEquals(2,first.get("/bookings",200).size());
        assertEquals(0,second.get("/bookings",200).size());
        assertEquals(404,second.send("GET","/bookings/"+id,null,null).statusCode());
        assertEquals(403,second.send("POST","/bookings/"+id+"/confirm","{}","application/json").statusCode());
        assertEquals(409,second.send("POST","/bookings",request,"application/json").statusCode());
        desk.write("POST","/bookings/"+id+"/confirm","{}",204);
        String block="{"+dates+",\"reason\":\"Maintenance\"}";
        assertEquals(409,admin.send("POST","/admin/rooms/"+room+"/blocks",block,"application/json").statusCode());
        admin.write("POST","/bookings/"+id+"/cancel","{}",204);
        long blockId=admin.write("POST","/admin/rooms/"+room+"/blocks",block,201).get("id").asLong();
        assertEquals(0,first.get("/rooms/available?checkIn="+start+"&checkOut="+end,200).size());
        assertEquals(409,second.send("POST","/bookings",request,"application/json").statusCode());
        assertEquals(403,desk.send("DELETE","/admin/rooms/"+room+"/blocks/"+blockId,null,null).statusCode());
        admin.write("DELETE","/admin/rooms/"+room+"/blocks/"+blockId,null,204);
        assertEquals(1,first.get("/rooms/available?checkIn="+start+"&checkOut="+end+"&capacity=2",200).size());
        long secondId=second.write("POST","/bookings",request,201).get("id").asLong();
        JsonNode moved=desk.write("PUT","/bookings/"+secondId,"{\"roomId\":"+room+",\"checkIn\":\""+start+"\",\"checkOut\":\""+end.plusDays(1)+"\"}",200);
        assertEquals(10500,moved.get("totalAmount").asInt());
        assertEquals(403,first.send("PUT","/bookings/"+secondId,request,"application/json").statusCode());
        assertEquals(1,desk.get("/dashboard?date="+start,200).get("occupiedRooms").asInt());
        long concurrentRoom=admin.write("POST","/rooms","{\"number\":\"102\",\"category\":\"STANDARD\",\"capacity\":3,\"pricePerNight\":4000}",201).get("id").asLong();
        String concurrentRequest="{\"roomId\":"+concurrentRoom+","+dates+"}";
        try(var executor=java.util.concurrent.Executors.newFixedThreadPool(2)){
            var barrier=new java.util.concurrent.CyclicBarrier(2);
            var firstResult=executor.submit(()->{barrier.await();return first.send("POST","/bookings",concurrentRequest,"application/json").statusCode();});
            var secondResult=executor.submit(()->{barrier.await();return second.send("POST","/bookings",concurrentRequest,"application/json").statusCode();});
            var statuses=new ArrayList<>(List.of(firstResult.get(15,java.util.concurrent.TimeUnit.SECONDS),secondResult.get(15,java.util.concurrent.TimeUnit.SECONDS)));
            Collections.sort(statuses);
            assertEquals(List.of(201,409),statuses);
        }
    }
}
