package com.jay2121js.learnspare.util;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jay2121js.learnspare.entity.User;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

@Slf4j
@Service
public class Cookies {
    private static final Duration SESSION_LIFETIME = Duration.ofDays(1);
    private final ObjectMapper mapper;
    private final HttpServletRequest request;

    public Cookies(ObjectMapper mapper, HttpServletRequest request) {
        this.mapper = mapper;
        this.request = request;
    }

    public void setCookies(User user, String jwt, HttpServletResponse response) {
        write(response, "jwt", jwt, SESSION_LIFETIME, true);
        try {
            Map<String, String> userData = new HashMap<>();
            userData.put("name", user.getName());
            userData.put("email", user.getEmail());
            userData.put("role", user.getRole().name());
            String profile = URLEncoder.encode(mapper.writeValueAsString(userData), StandardCharsets.UTF_8);
            write(response, "user", profile, SESSION_LIFETIME, false);
        } catch (JsonProcessingException e) {
            log.warn("Could not write the display profile cookie");
        }
    }

    public void clearCookies(HttpServletResponse response) {
        write(response, "jwt", "", Duration.ZERO, true);
        write(response, "user", "", Duration.ZERO, false);
    }

    private void write(HttpServletResponse response, String name, String value, Duration maxAge, boolean httpOnly) {
        // Only relax Secure for a plain HTTP loopback API. A remote proxy may terminate TLS upstream.
        String host = request.getServerName();
        boolean localHttp = !request.isSecure() && ("localhost".equalsIgnoreCase(host)
                || "127.0.0.1".equals(host) || "[::1]".equals(host) || "::1".equals(host));
        ResponseCookie cookie = ResponseCookie.from(name, value)
                .path("/").maxAge(maxAge).httpOnly(httpOnly)
                .secure(!localHttp).sameSite(localHttp ? "Lax" : "None")
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
