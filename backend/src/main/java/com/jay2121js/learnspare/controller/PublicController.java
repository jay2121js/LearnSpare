package com.jay2121js.learnspare.controller;

import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import com.jay2121js.learnspare.dto.CourseDTO;
import com.jay2121js.learnspare.dto.CourseDetails;
import com.jay2121js.learnspare.dto.UserDTO;
import com.jay2121js.learnspare.entity.*;
import com.jay2121js.learnspare.enums.Role;
import com.jay2121js.learnspare.repository.CourseRepo;
import com.jay2121js.learnspare.repository.UserRepo;
import com.jay2121js.learnspare.service.AccountPrincipal;
import com.jay2121js.learnspare.service.CourseService;
import com.jay2121js.learnspare.util.Cookies;
import com.jay2121js.learnspare.util.JwtUtil;

import jakarta.servlet.http.HttpServletResponse;

import java.security.Principal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/Public")
public class PublicController {
    private CourseService courseService;
    @Autowired
    private AuthenticationManager authenticationManager;
    @Autowired
    private UserDetailsService userDetailsService;
    @Autowired
    private JwtUtil jwtUtil;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private UserRepo userRepository;
    @Autowired
    private CourseRepo courseRepo;

    @Autowired
    public PublicController(CourseService courseService) {
        this.courseService = courseService;
    }

    @Autowired
    private Cookies cookieService;

    @GetMapping("/AuthCourseInstructor")
    public boolean authCourseInstructor(@RequestParam("id") Long courseId, Principal principal) {
        if (principal == null) return false;
        var user = AccountPrincipal.of(principal);
        return courseService.isCourseOwnedByTeacher(user.id, courseId);
    }

    @GetMapping("/Courses/{CourseName}")
    public List<Course> getByCourseName(@PathVariable String CourseName) {
        return courseService.getCourseByName(CourseName);
    }
    @GetMapping("/course/{id}")
    public ResponseEntity<CourseDetails> getCourse(@PathVariable Long id, Principal principal) {
        return ResponseEntity.of(courseService.getCourseDetails(id,principal==null?null:AccountPrincipal.of(principal).id));
    }
    @GetMapping("/all/Course")
    public List<CourseDTO> getAllCourses() {
        return courseService.getLiteCourse(); // Make sure this method runs!
    }
    @GetMapping("/FilteredCourses")
    public Page<CourseDTO> listCourses(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 12, sort = "enrolledUsers", direction = Sort.Direction.DESC)
            Pageable pageable
    ) {
        return courseRepo.findBestCoursesByFiltersDTO(category, difficulty, search, pageable);
    }
    @GetMapping("/ok")
    public ResponseEntity<String> getOk() {
        return ResponseEntity.ok("ok");
    }

    @GetMapping("/session")
    public ResponseEntity<Map<String, Object>> getSession(Principal principal) {
        var user = AccountPrincipal.of(principal);

        Map<String, Object> userData = new HashMap<>();
        userData.put("name", user.name);
        userData.put("email", user.email);
        userData.put("role", user.role.name());
        userData.put("userId", user.id);
        userData.put("avatar", user.avatar);
        return ResponseEntity.ok(userData);
    }

    @GetMapping("/enrolled-ids")
    public List<Long> getEnrolledCourseIds(Principal principal) {
        var user = AccountPrincipal.of(principal);
        return courseService.getEnrolledCourseIdsForCurrentUser(user.id);
    }

    @GetMapping("/owned-ids")
    public List<Long> getOwnedCourseIds(Principal principal) {
        var user = AccountPrincipal.of(principal);
        return user.role == Role.TEACHER
                ? courseService.getOwnedCourseIdsForCurrentUser(user.id) : List.of();
    }

    @GetMapping("/is-enrolled/{courseId}")
    public boolean isEnrolled(@PathVariable Long courseId, Principal principal) {
        var user = AccountPrincipal.of(principal);
        return courseService.isUserEnrolledInCourse(user.id, courseId);
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody User user, HttpServletResponse response) {
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(user.getUsername(), user.getPassword())
            );
            UserDetails userDetails = userDetailsService.loadUserByUsername(user.getUsername());
            User dbUser = userRepository.findByUsername(userDetails.getUsername());
            String jwtToken = jwtUtil.generateToken(dbUser);
            cookieService.setCookies(dbUser,jwtToken, response);


            return ResponseEntity.ok(new UserResponse(userDetails.getUsername(), dbUser.getAvatar()));
        } catch (Exception e) {
            return ResponseEntity.status(403).body("Invalid username or password");
        }
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody UserDTO userDTO, HttpServletResponse response) {
        try {
            if (userDTO.getUsername().isBlank() || userDTO.getPassword().getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)
                return ResponseEntity.badRequest().body("Check the username and password length.");
            if ("".equals(userDTO.getEmail())) userDTO.setEmail(null);
            if (userRepository.existsByUsernameOrEmail(userDTO.getUsername(),userDTO.getUsername())) {
                return ResponseEntity.status(400).body("Username already exists");
            }
            if (userDTO.getEmail() != null && userRepository.existsByUsernameOrEmail(userDTO.getEmail(),userDTO.getEmail())) {
                return ResponseEntity.status(400).body("Email already exists");
            }

            User user = new User();
            user.setUsername(userDTO.getUsername());
            user.setPassword(passwordEncoder.encode(userDTO.getPassword()));
            user.setName(userDTO.getName());
            user.setGender(userDTO.getGender());
            user.setEmail(userDTO.getEmail());
            user.setPhone(userDTO.getPhone());
            user.setAddress(userDTO.getAddress());
            String roleInput = userDTO.getRole().toUpperCase();
            if (roleInput.equals("STUDENT") || roleInput.equals("ROLE_STUDENT")) {
                user.setRole(Role.STUDENT);
                Student student = new Student();
                student.setUser(user);
                user.setStudent(student);
            } else if (roleInput.equals("TEACHER") || roleInput.equals("ROLE_TEACHER")) {
                user.setRole(Role.TEACHER);
                Teacher teacher = new Teacher();
                Student student = new Student();
                student.setUser(user);
                teacher.setUser(user);
                user.setStudent(student);
                user.setTeacher(teacher);
            } else {
                return ResponseEntity.status(400).body("Invalid role. Use 'STUDENT' or 'TEACHER'");
            }
            user.setAvatar(null); // No default avatar
            userRepository.save(user);

            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(user.getUsername(), userDTO.getPassword())
            );
            String jwtToken = jwtUtil.generateToken(user);
            cookieService.setCookies(user,jwtToken, response);

            return ResponseEntity.ok(new GoogleUserResponse(user.getUsername(), user.getAvatar()));
        } catch (Exception e) {
            return ResponseEntity.status(400).body("Registration failed");
        }
    }


    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletResponse response) {
        cookieService.clearCookies(response);
        return ResponseEntity.ok().build();
    }
}

class UserResponse {
    private String username;
    private String avatar;

    public UserResponse(String username, String avatar) {
        this.username = username;
        this.avatar = avatar;
    }

    public String getUsername() {
        return username;
    }

    public String getAvatar() {
        return avatar;
    }
}
