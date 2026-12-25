package com.jay2121js.learnspare.filter;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import lombok.extern.slf4j.Slf4j;
import java.io.IOException;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;

@Component
@Order(-110)
@Slf4j
public class RequestGuard extends OncePerRequestFilter {
    private final Map<String,AtomicInteger> counters=new HashMap<>();
    private long minute;
    @Value("${app.frontend-uri:http://localhost:3000}") String origin;
    @Value("${app.environment:production}") String environment;
    @Value("${app.limits.auth:30}") int auth;
    @Value("${app.limits.upload:20}") int uploads;

    private synchronized boolean allow(String key,int max) {
        long now=System.currentTimeMillis()/60000;
        if(now!=minute){counters.clear();minute=now;}
        if(counters.size()>=20000 && !counters.containsKey(key)) return false;
        return counters.computeIfAbsent(key,k->new AtomicInteger()).incrementAndGet()<=max;
    }
    private void reject(HttpServletResponse res,int code,String message) throws IOException {
        res.setStatus(code);
        res.setContentType("application/json");
        res.getWriter().write("{\"message\":\""+message+"\"}");
    }
    @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)
            throws IOException, ServletException {
        long start=System.nanoTime();
        String id=UUID.randomUUID().toString();
        res.setHeader("X-Request-Id",id);
        String path=req.getRequestURI().substring(req.getContextPath().length());
        String from=req.getHeader("Origin");
        try(var ignored=MDC.putCloseable("requestId",id)) {
            try {
                if(!Set.of("GET","HEAD","OPTIONS").contains(req.getMethod()) && !path.equals("/webhook/cloudinary")) {
                    boolean login=path.equals("/Public/login") || path.equals("/Public/register") || path.startsWith("/auth/google/");
                    boolean known=origin.replaceAll("/+$","").equals(from);
                    boolean missing=from==null && (req.getCookies()!=null || login) && !"test".equals(environment)
                            && !"XMLHttpRequest".equals(req.getHeader("X-Requested-With"));
                    if((from!=null && !known) || missing) {
                        reject(res,403,"Request origin rejected.");
                        return;
                    }
                    boolean upload=path.equals("/Instructor/addVideo") || path.contains("/UpdateVideoFile/")
                            || path.contains("/files/") || path.contains("Thumbnail") || path.equals("/Instructor/New-Course");
                    String group=login?"auth":upload?"upload":path.endsWith("/attempts")?"exam":"write";
                    if(!allow(group+":"+req.getRemoteAddr(),login?auth:upload?uploads:group.equals("exam")?30:300)) {
                        res.setHeader("Retry-After",String.valueOf(60-System.currentTimeMillis()/1000%60));
                        if(known) {
                            res.setHeader("Access-Control-Allow-Origin",from);
                            res.setHeader("Access-Control-Allow-Credentials","true");
                        }
                        reject(res,429,"Too many requests. Please wait a minute.");
                        return;
                    }
                }
                chain.doFilter(req,res);
            } finally {
                long ms=(System.nanoTime()-start)/1000000;
                if(ms>=750 || res.getStatus()>=400) {
                    log.info("HTTP {} {} status={} durationMs={}",req.getMethod(),
                        req.getAttribute("org.springframework.web.servlet.HandlerMapping.bestMatchingPattern"),res.getStatus(),ms);
                }
            }
        }
    }
}
