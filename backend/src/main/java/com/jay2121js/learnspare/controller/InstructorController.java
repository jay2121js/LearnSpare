package com.jay2121js.learnspare.controller;

import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import com.jay2121js.learnspare.dto.CourseDTO;
import com.jay2121js.learnspare.dto.UserDTO;
import com.jay2121js.learnspare.dto.VideoDTO;
import com.jay2121js.learnspare.entity.Course;
import com.jay2121js.learnspare.entity.User;
import com.jay2121js.learnspare.repository.CourseRepo;
import com.jay2121js.learnspare.repository.TeacherRepo;
import com.jay2121js.learnspare.service.*;
import com.jay2121js.learnspare.util.NullProperties;

import java.util.List;


@RestController
@RequestMapping("/Instructor")
public class InstructorController {

    private final VideoService videoService;
    private final NullProperties nullProperties;
    private final CourseService courseService;
    private final UserService userService;

    @Autowired
    private TeacherRepo teacherRepo;
    @Autowired
    private TeacherService teacherService;
    @Autowired
    private CourseRepo courseRepo;

    @Autowired
    public InstructorController(NullProperties nullProperties, CourseService courseService, UserService userService, VideoService videoService) {
        this.nullProperties = nullProperties;
        this.courseService = courseService;
        this.userService = userService;
        this.videoService = videoService;
    }

    @DeleteMapping("/Delete")
    public ResponseEntity<String> deleteInstructor() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        User user = userService.findByUsername(auth.getName());
        if (user != null && user.getTeacher() != null) {
            teacherRepo.deleteByTeacherId(user.getTeacher().getTeacherId());
            userService.deleteUser(user.getUsername());
            return ResponseEntity.ok("Instructor and associated user deleted successfully.");
        }
        return ResponseEntity.badRequest().body("Failed to delete instructor.");
    }

    @GetMapping("/Details")
    public ResponseEntity<User> getInstructorById() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        User user = userService.findByUsername(auth.getName());
        if (user != null) {
            return ResponseEntity.ok(user);
        }
        return ResponseEntity.status(404).build();
    }

    @PutMapping("/Update")
    public ResponseEntity<String> updateInstructor(@RequestBody UserDTO userDTO) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        User existingUser = userService.findByUsername(auth.getName());
        if (existingUser != null) {
            BeanUtils.copyProperties(userDTO, existingUser, nullProperties.getNullProperty(userDTO));
            if (userDTO.getPassword() == null) {
                userService.save(existingUser);
            } else {
                userService.update(existingUser);
            }
            return ResponseEntity.ok("User updated successfully.");
        }
        return ResponseEntity.badRequest().body("User update failed.");
    }


    @PostMapping("/New-Course")
    public ResponseEntity<String> addCourse(
            @RequestParam(defaultValue="false") boolean draft,
            @RequestParam("title") String title,
            @RequestParam("courseName") String courseName,
            @RequestParam("category") String category,
            @RequestParam("difficultyLevel") String difficultyLevel,
            @RequestParam("price") double price,
            @RequestParam("file") MultipartFile file) {
        if (category.isBlank() || title.isBlank() || courseName.isBlank() || file.isEmpty()
                || !Double.isFinite(price) || price < 0) {
            return ResponseEntity.badRequest().body("Check the course details and thumbnail.");
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        User user = userService.findByUsername(auth.getName());
        if (user != null && user.getTeacher() != null) {
            Course course = new Course();
            if (draft) course.setPublication("DRAFT");
            course.setCourseName(courseName);
            course.setDifficultyLevel(difficultyLevel);
            course.setCategory(category.trim());
            course.setPrice(price);
            course.setTitle(title);
            course.setTeacherName(user.getName());
            course.setInstructor(user.getTeacher());
            if (!videoService.uploadThumbnail(file, course)) {
                return ResponseEntity.status(502).body("Thumbnail upload failed.");
            }
            return ResponseEntity.ok("Course added successfully.");
        }
        return ResponseEntity.badRequest().body("Course creation failed.");
    }



    @GetMapping("/My-Courses")
    public ResponseEntity<List<CourseDTO>> getMyCourses() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return ResponseEntity.ok(courseRepo.findOwnedCoursesByUserIdLite(AccountPrincipal.of(auth).id));
    }

    @PutMapping(value = "/UpdateVideoDetails/{Vid}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<String> updateVideo(
            @RequestParam("title") String title,
            @RequestParam("description") String description,
            @PathVariable Long Vid ){
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        long uid = AccountPrincipal.of(auth).id;
        Course course = courseService.getByVideoId(Vid);
        if (courseService.isCourseOwnedByTeacher(uid,course.getCourseId())){
            videoService.updateVideoDetails(title,description,Vid);
            return ResponseEntity.ok("Video details updated successfully.");
        }
        return ResponseEntity.status(403).body("Unauthorized to update this video.");
    }

    @PutMapping(value = "/UpdateVideoFile/{Vid}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<String> updateVideoFile(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value="title", required=false) String title,
            @RequestParam(value="description", required=false) String description,
            @PathVariable Long Vid ){
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        long uid = AccountPrincipal.of(auth).id;
        Course course = courseService.getByVideoId(Vid);
        if (courseService.isCourseOwnedByTeacher(uid,course.getCourseId())){
            if (file == null || file.isEmpty()) {
                return ResponseEntity.status(400).body("File is empty.");
            }
            if (!videoService.updateVideo(file,Vid,title,description)) return ResponseEntity.status(502).body("Video replacement failed.");
            return ResponseEntity.ok("Video File updated successfully.");
        }
        return ResponseEntity.status(403).body("Unauthorized to update this video.");
    }


    @DeleteMapping("/DeleteVideoFromCourses/{Vid}")
    public ResponseEntity<String> deleteVideoFromCourses(@PathVariable Long Vid) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        long uid = AccountPrincipal.of(auth).id;
        Course course = courseService.getByVideoId(Vid);
        if (course != null && courseService.isCourseOwnedByTeacher(uid, course.getCourseId())) {
            if (videoService.deleteVideo(Vid)) {
                return ResponseEntity.ok("Video deleted from course.");
            }
            return ResponseEntity.status(502).body("Could not delete video.");
        }
        return ResponseEntity.status(403).body("Unauthorized to delete this video.");
    }

    @PostMapping("/addVideo")
    public ResponseEntity<String> addVideo(@RequestParam("title") String title,
                                           @RequestParam("courseId") Long courseId,
                                           @RequestParam("description") String description,
                                           @RequestParam("file") MultipartFile video) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        long id = AccountPrincipal.of(auth).id;
        if (courseService.isCourseOwnedByTeacher(id, courseId)) {
            if (videoService.createVideo(video, title, description, courseId)) {
                return ResponseEntity.ok("Video uploaded successfully.");
            }
            return ResponseEntity.status(500).body("Failed to upload video. Please try again.");
        }
        return ResponseEntity.status(403).body("Unauthorized to upload video.");
    }
}
