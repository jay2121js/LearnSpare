package com.jay2121js.learnspare.controller;

import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponse;
import org.springframework.dao.DataIntegrityViolationException;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@RestControllerAdvice
public class ApiErrors {
    @ExceptionHandler(Exception.class)
    public ResponseEntity<?> handle(Exception e,HttpServletResponse response) throws Exception {
        if(response.isCommitted()) throw e;
        int status=e instanceof ErrorResponse r?r.getStatusCode().value():
                e instanceof DataIntegrityViolationException?409:
                e instanceof IllegalArgumentException || e instanceof org.springframework.http.converter.HttpMessageNotReadableException?400:500;
        String message=switch(status) {
            case 400 -> "Check the submitted fields.";
            case 401 -> "Sign in to continue.";
            case 403 -> "You do not have access.";
            case 404 -> "This item was not found.";
            case 409 -> "This item has changed. Refresh and try again.";
            case 413 -> "This file is too large.";
            default -> "The request could not be completed.";
        };
        if(e instanceof ResponseStatusException ex && ex.getReason()!=null && status<500) message=ex.getReason();
        if(status>=500) log.error("Request failed with {}",e.getClass().getName());
        return ResponseEntity.status(status).body(Map.of("message",message,"requestId",String.valueOf(response.getHeader("X-Request-Id"))));
    }
}
