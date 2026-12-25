package com.jay2121js.learnspare.controller;

import com.cloudinary.Cloudinary;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jay2121js.learnspare.service.VideoDelivery;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;

@RestController
@RequiredArgsConstructor
public class WebhookController {
    private final Cloudinary cloudinary;
    private final ObjectMapper json;
    private final VideoDelivery delivery;

    @PostMapping("/webhook/cloudinary")
    public ResponseEntity<Void> handleCloudinaryWebhook(@RequestBody String body,
            @RequestHeader("X-Cld-Timestamp") String timestamp,
            @RequestHeader("X-Cld-Signature") String signature) throws IOException {
        if (!timestamp.matches("[0-9]{10}") ||
                !cloudinary.verifyNotificationSignature(body,timestamp,signature,3600))
            return ResponseEntity.status(403).build();
        var event=json.readTree(body);
        String id=event.path("public_id").asText("");
        if (!id.isBlank() && "video".equals(event.path("resource_type").asText())) delivery.expedite(id);
        return ResponseEntity.noContent().build();
    }
}
