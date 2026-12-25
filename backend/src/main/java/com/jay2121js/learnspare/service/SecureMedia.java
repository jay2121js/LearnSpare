package com.jay2121js.learnspare.service;

import com.cloudinary.Cloudinary;
import com.jay2121js.learnspare.repository.CourseRepo;
import com.jay2121js.learnspare.repository.VideoRepo;

import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;
import java.net.URI;
import java.security.Principal;
import javax.net.ssl.HttpsURLConnection;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequiredArgsConstructor
public class SecureMedia {
    private final VideoRepo videos;
    private final CourseRepo courses;
    private final Cloudinary cloud;

    static String source(Cloudinary cloud,String id) {
        return cloud.url().resourceType("video").type("authenticated").signed(true).secure(true).format("mp4").generate(id);
    }

    @GetMapping("/User/media/{id}")
    public void play(Principal principal,@PathVariable long id,@RequestHeader(value="Range",required=false) String range,
                     HttpServletResponse response) throws IOException {
        long uid=AccountPrincipal.of(principal).id;
        var v=videos.findById(id).orElseThrow(()->new ResponseStatusException(NOT_FOUND));
        long course=v.getCourse().getCourseId();
        if(!courses.isCourseEnrolledByUser(uid,course) && !courses.isCourseOwnedByUser(uid,course))
            throw new ResponseStatusException(FORBIDDEN);
        if(!v.playable() || v.getVideoUrl()==null) throw new ResponseStatusException(NOT_FOUND);
        if(range!=null && !range.matches("bytes=(?:[0-9]{1,19}-[0-9]{0,19}|-[0-9]{1,19})"))
            throw new ResponseStatusException(REQUESTED_RANGE_NOT_SATISFIABLE);
        String url=v.getVideoUrl().contains("/video/authenticated/")?source(cloud,v.getVideoPublicId()):v.getVideoUrl();
        URI uri=URI.create(url).normalize();
        if(!"https".equals(uri.getScheme()) || !"res.cloudinary.com".equals(uri.getRawAuthority()) ||
                !uri.getRawPath().startsWith("/"+cloud.config.cloudName+"/video/")) throw new ResponseStatusException(BAD_GATEWAY);
        var connection=(HttpsURLConnection)uri.toURL().openConnection();
        connection.setConnectTimeout(5000);
        connection.setReadTimeout(20000);
        connection.setInstanceFollowRedirects(false);
        if(range!=null) connection.setRequestProperty("Range",range);
        try {
            int status=connection.getResponseCode();
            if(status!=200 && status!=206 && status!=416) throw new ResponseStatusException(BAD_GATEWAY);
            response.setStatus(status);
            response.setHeader("Cache-Control","private, no-store");
            response.setHeader("Accept-Ranges","bytes");
            response.setContentType("video/mp4");
            if(connection.getHeaderField("Content-Range")!=null)
                response.setHeader("Content-Range",connection.getHeaderField("Content-Range"));
            if(status==416) return;
            if(connection.getContentLengthLong()>=0) response.setContentLengthLong(connection.getContentLengthLong());
            try(var in=connection.getInputStream()) { in.transferTo(response.getOutputStream()); }
        } finally { connection.disconnect(); }
    }
}
