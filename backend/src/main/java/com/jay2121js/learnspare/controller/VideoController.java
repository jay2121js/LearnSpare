package com.jay2121js.learnspare.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import com.jay2121js.learnspare.entity.Course;
import com.jay2121js.learnspare.entity.User;
import com.jay2121js.learnspare.entity.Video;
import com.jay2121js.learnspare.service.CourseService;
import com.jay2121js.learnspare.service.UserService;
import com.jay2121js.learnspare.service.VideoService;

import java.util.List;

@RestController
@RequestMapping("/Video")
public class VideoController {
    @Autowired
    private VideoService videoService;
    @Autowired
    private UserService userService;
    @Autowired
    private CourseService courseService;


    @GetMapping("/Cid/{Cid}")
    public ResponseEntity<List<Video>> getAllVideos(@PathVariable Long Cid){
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        User user = userService.findByUsername(auth.getName());
        Course course = courseService.getCourseById(Cid);
        if (course != null && courseService.isUserEnrolledInCourse(user.getId(), Cid)) {
            return new ResponseEntity<>(course.getVideos(), HttpStatus.OK);
        }
        return new ResponseEntity<>(HttpStatus.NOT_FOUND);
    }
    @GetMapping("/{id}")
    public Video getById(@PathVariable  Long id){
        var video=videoService.getVideoById(id);
        if(video==null) throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND);
        long uid=com.jay2121js.learnspare.service.AccountPrincipal.of(SecurityContextHolder.getContext().getAuthentication()).id;
        long course=video.getCourse().getCourseId();
        if(!courseService.isCourseOwnedByTeacher(uid,course) && !courseService.isUserEnrolledInCourse(uid,course))
            throw new org.springframework.web.server.ResponseStatusException(HttpStatus.FORBIDDEN);
        return video;
    }


}
