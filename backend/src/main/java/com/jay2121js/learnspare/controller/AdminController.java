package com.jay2121js.learnspare.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import com.jay2121js.learnspare.entity.Course;
import com.jay2121js.learnspare.entity.Student;
import com.jay2121js.learnspare.entity.Teacher;
import com.jay2121js.learnspare.entity.User;
import com.jay2121js.learnspare.service.CourseService;
import com.jay2121js.learnspare.service.StudentService;
import com.jay2121js.learnspare.service.TeacherService;
import com.jay2121js.learnspare.service.UserService;

import java.util.List;
@RestController
@RequestMapping("/Admin")
public class AdminController {

        private StudentService studentService;
        private UserService userService;
        private CourseService courseService;
        private TeacherService teacherService;

        @Autowired
        public AdminController(StudentService studentService, UserService userService, CourseService courseService, TeacherService teacherService) {
            this.studentService = studentService;
            this.userService = userService;
            this.courseService = courseService;
            this.teacherService = teacherService;
        }

        @GetMapping("/username/{username}")
        public User getUserByUsername(@PathVariable String username) {
            return userService.findByUsername(username);
        }

        @DeleteMapping("/username/{username}")
        public void deleteUserByUsername(@PathVariable String username) {
         userService.deleteUser(username);
        }

        @GetMapping("All-Courses")
        public List<Course> getAllCourses() {
            return courseService.getAllCourses();
        }

        @GetMapping("/Students")
        public List<Student> getAllStudents() {
        return studentService.getAllStudent();
        }

        @GetMapping("/Teacher")
        public List<Teacher> getAllTeachers() {
            return teacherService.getAllStudent();
        }
}
