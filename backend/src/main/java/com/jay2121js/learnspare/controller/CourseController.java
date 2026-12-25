package com.jay2121js.learnspare.controller;

import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import com.jay2121js.learnspare.dto.CourseDTO;
import com.jay2121js.learnspare.entity.Course;
import com.jay2121js.learnspare.entity.User;
import com.jay2121js.learnspare.repository.VideoRepo;
import com.jay2121js.learnspare.service.CourseService;
import com.jay2121js.learnspare.service.UserService;
import com.jay2121js.learnspare.service.VideoService;
import com.jay2121js.learnspare.util.NullProperties;

@RestController
@RequestMapping("/Courses")
public class CourseController {
    private final VideoService videoService;
    private final VideoRepo videoRepo;
    private  CourseService courseService;
    private UserService userService;
    private NullProperties nullProperties;
    @Autowired
    public CourseController(CourseService courseService, NullProperties nullProperties, UserService userService, VideoService videoService, VideoRepo videoRepo) {
        this.courseService = courseService;
        this.nullProperties = nullProperties;
        this.userService = userService;
        this.videoService = videoService;
        this.videoRepo = videoRepo;
    }

    @PutMapping(value = "/updateCourse/{id}", consumes = "multipart/form-data")
    public void updateCourse(
            @RequestPart(value = "courseName") String courseName,
            @RequestPart(value = "title") String title,
            @RequestPart(value = "description") String description,
            @RequestPart(value = "category") String category,
            @RequestPart(value = "price") String price,
            @RequestPart(value = "difficultyLevel") String difficultyLevel,
            @PathVariable Long id
    ) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        User user = userService.findByUsername(auth.getName());
        Course course = courseService.getCourseById(id);
        if (courseService.isCourseOwnedByTeacher(user.getId(),id)){
            course.setDifficultyLevel(difficultyLevel);
            course.setPrice(Double.parseDouble(price));
            course.setTitle(title);
            course.setDescription(description);
            course.setCourseName(courseName);
            course.setCategory(category);
            courseService.save(course);
        } else throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN);

    }
    @PutMapping(value = "/updateCourseThumbnail/{id}", consumes = "multipart/form-data")
    public void updateCourseThumbnail(
            @RequestPart(value ="file") MultipartFile file,
            @PathVariable Long id
    ) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        User user = userService.findByUsername(auth.getName());
        Course course = courseService.getCourseById(id);
        if (courseService.isCourseOwnedByTeacher(user.getId(),id)){
           videoService.updateThumbnail(file,course);
        } else throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN);
    }

    @Transactional
    @DeleteMapping("/delete/{courseId}")
    public ResponseEntity<?> deleteCourse(@PathVariable Long courseId) {
        String username = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userService.findByUsername(username);
        if (user == null || !courseService.isCourseOwnedByTeacher(user.getId(), courseId)) {
            return ResponseEntity.status(403).body("Only the course owner can delete this course.");
        }
        videoRepo.deleteByCourseCourseId(courseId);
        courseService.deleteCourseById(courseId);
        return ResponseEntity.ok("Course and videos deleted");
    }
}
