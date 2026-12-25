package com.jay2121js.learnspare.controller;

import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import com.jay2121js.learnspare.dto.CourseDTO;
import com.jay2121js.learnspare.dto.UserDTO;
import com.jay2121js.learnspare.entity.Course;
import com.jay2121js.learnspare.entity.User;
import com.jay2121js.learnspare.repository.CourseRepo;
import com.jay2121js.learnspare.service.AccountPrincipal;
import com.jay2121js.learnspare.service.CourseService;
import com.jay2121js.learnspare.service.UserService;
import com.jay2121js.learnspare.service.VideoService;
import com.jay2121js.learnspare.util.NullProperties;

import java.util.List;


@RestController
@RequestMapping("/Student")
public class StudentController {

    private NullProperties nullProperties;
    private UserService userService;
    @Autowired
    VideoService videoService;
    @Autowired
    CourseService courseService;
    @Autowired
    private CourseRepo courseRepo;

    @Autowired
    public StudentController(NullProperties nullProperties, UserService userService) {
        this.nullProperties = nullProperties;
        this.userService = userService;
    }

    @PutMapping("/update")
    public void updateStudent(@RequestBody UserDTO user) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        User old = userService.findByUsername(auth.getName());
        BeanUtils.copyProperties(user, old, nullProperties.getNullProperty(user));
        if (user.getPassword()!=null) {
            userService.update(old);
        }else{
            userService.save(old);
        }
    }

    @GetMapping("/details")
    public User getStudentByUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return userService.findByUsername(auth.getName());
    }


    @DeleteMapping("/delete")
    public void deleteStudentByUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        userService.deleteUser(auth.getName());
    }

    @PostMapping("/Enroll-In/{cId}")
    public void enroll(@PathVariable Long cId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        userService.enrollCourse(auth.getName(), cId);
    }

    @GetMapping("/play/{vid}")
    public String play(@PathVariable Long vid) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        User user = userService.findByUsername(auth.getName());
        Course course = courseService.getByVideoId(vid);
        if (course != null && courseService.isUserEnrolledInCourse(user.getId(), course.getCourseId())) {
            var v=videoService.getVideoById(vid);
            if(v.playable()) return v.getHlsUrl()!=null?v.getHlsUrl():"/User/media/"+vid;
        }
        return null;
    }
    @GetMapping("/My-Courses")
    public List<CourseDTO> getEnrolledCourses() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        long userId = AccountPrincipal.of(auth).id;
        return courseRepo.findEnrolledCoursesByUserId(userId);
    }


}
