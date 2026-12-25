package com.jay2121js.learnspare.util;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.jay2121js.learnspare.entity.User;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtUtil {
    private final SecretKey key;
    public JwtUtil(@Value("${jwt.secret}") String secret) {
        key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    public record Session(long id, int version) {}
    public Session read(String token) {
        var claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
        Integer version = claims.get("session", Integer.class);
        if (claims.getExpiration() == null || version == null) return null;
        return new Session(Long.parseLong(claims.getSubject()), version);
    }

    public String generateToken(User user) {
        var now = Instant.now();
        return Jwts.builder().subject(user.getId().toString())
                .claim("session", user.getSessionVersion())
                .issuedAt(Date.from(now)).expiration(Date.from(now.plusSeconds(86400)))
                .signWith(key).compact();
    }
}
