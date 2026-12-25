package com.jay2121js.learnspare.service;

import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.jay2121js.learnspare.entity.Course;
import com.jay2121js.learnspare.entity.Student;
import com.jay2121js.learnspare.entity.Teacher;
import com.jay2121js.learnspare.entity.User;
import com.jay2121js.learnspare.enums.Role;
import com.jay2121js.learnspare.repository.CourseRepo;
import com.jay2121js.learnspare.repository.UserRepo;

import java.util.List;

@Service
public class UserService {
    @Autowired
    private com.jay2121js.learnspare.learning.Notifications notifications;
    private CourseRepo courseRepo;
    private UserRepo userRepo;
    private PasswordEncoder passwordEncoder;


    @Autowired
    public UserService(CourseRepo courseRepo, UserRepo userRepo, PasswordEncoder passwordEncoder) {
        this.courseRepo = courseRepo;
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
    }



    public List<Course> getCourses(String username) {
        return userRepo.findByUsername(username).getStudent().getCourses();
    }

    public void save(User user){
       userRepo.save(user);
    }

    public void update(User user){
         if (user.getPassword()==null || user.getPassword().length()<8
                 || user.getPassword().getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)
             throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Choose a password of at least 8 characters and at most 72 bytes.");
         user.setSessionVersion(user.getSessionVersion()+1);
         user.setPassword(passwordEncoder.encode(user.getPassword()));
         userRepo.save(user);
    }
    @Transactional
    public void saveUser(User user, String role){
        User existingUser = findByUsername(user.getUsername());
        if (existingUser != null) {
            return;
        }
        if (role.equalsIgnoreCase("STUDENT")) {
            user.setRole(Role.STUDENT);
            Student student = new Student();
            student.setUser(user); // Associate user with student
            user.setStudent(student);
        } else if (role.equalsIgnoreCase("TEACHER")) {
            user.setRole(Role.TEACHER);
            Teacher teacher = new Teacher();
            teacher.setUser(user);
            user.setTeacher(teacher);

        }
        user.setPassword(passwordEncoder.encode(user.getPassword()));
        save(user);
    }

    public User findByUsername(String username){
        User user = userRepo.findByUsername(username);
        if (user == null) {
            user = userRepo.findByEmail(username);
        }
        return user;
    }
    @Transactional
    public void enrollCourse(String username, Long courseId) {
        User user = findByUsername(username);
        if (user == null || user.getStudent() == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Student profile required");
        }
        Course course = courseRepo.findById(courseId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found"));
        if (courseRepo.isCourseEnrolledByUser(user.getId(), courseId)) return;
        if (!"PUBLISHED".equals(course.getPublication()) || courseRepo.isCourseOwnedByUser(user.getId(),courseId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);

        user.getStudent().getCourses().add(course);
        course.setEnrolledUsers(course.getEnrolledUsers() + 1);
        notifications.enrolled(courseId,user.getId(),false);
    }

    @Transactional
    public void deleteUser(String username){
      userRepo.deleteByUsername(username);
    }


}
