package com.jay2121js.learnspare.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.net.ssl.HttpsURLConnection;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;

@Component
public class PlaybackProbe {
    private final String prefix;

    public PlaybackProbe(@Value("${cloudinary.cloud-name}") String cloud) {
        prefix="/"+cloud+"/video/upload/";
    }

    public boolean available(String address,boolean hls) {
        if (address==null) return false;
        try {
            URI uri=URI.create(address).normalize();
            if (!"https".equals(uri.getScheme()) || !"res.cloudinary.com".equals(uri.getRawAuthority())
                    || (!uri.getRawPath().startsWith(prefix) && !uri.getRawPath().startsWith(prefix.replace("/upload/","/authenticated/")))) return false;
            var connection=(HttpsURLConnection)uri.toURL().openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(2500);
            connection.setReadTimeout(4000);
            if (!hls) connection.setRequestProperty("Range","bytes=0-1023");
            try {
                int status=connection.getResponseCode();
                if (status!=200 && status!=206) return false;
                try (var input=connection.getInputStream()) {
                    byte[] bytes=input.readNBytes(4096);
                    if (!hls) return bytes.length>0 && "video/mp4".equalsIgnoreCase(connection.getContentType());
                    String manifest=new String(bytes, StandardCharsets.UTF_8).stripLeading();
                    return manifest.startsWith("#EXTM3U") &&
                            (manifest.contains("#EXT-X-STREAM-INF") || manifest.contains("#EXTINF"));
                }
            } finally {
                connection.disconnect();
            }
        } catch (IOException | IllegalArgumentException e) {
            return false;
        }
    }
}
