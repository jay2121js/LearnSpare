package com.jay2121js.learnspare.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import com.jay2121js.learnspare.dto.UserDTO;
import com.jay2121js.learnspare.entity.User;
import com.jay2121js.learnspare.repository.UserRepo;
import com.jay2121js.learnspare.service.UserService;
@RequestMapping("/User")
@RestController
public class UserController {
    @Autowired
    private UserService userService;
    @Autowired
    private UserRepo userRepo;
    @Autowired private com.jay2121js.learnspare.util.JwtUtil jwt;
    @Autowired private com.jay2121js.learnspare.util.Cookies cookies;
    @GetMapping("/userdata")
    public ResponseEntity<UserDTO> getUserdata() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        UserDTO user = userRepo.findLiteUserDetail(auth.getName(),auth.getName());
        return ResponseEntity.ok(user);
    }
    @PutMapping(value = "/profileupdate", consumes = "multipart/form-data")
    public void  updateProfile(
            @RequestParam("username") String  username,
            @RequestParam("fullName") String  fullName,
            @RequestParam("gender") String  gender,
            @RequestParam("phone") String  phone,
            @RequestParam("address") String  address,
            @RequestParam("email") String email
    ){
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        User user = userService.findByUsername(auth.getName());
        if (username.isBlank() || email.isBlank()
                || userRepo.existsByIdNotAndEmail(user.getId(),email)
                || userRepo.existsByIdNotAndUsername(user.getId(),email)
                || userRepo.existsByIdNotAndUsername(user.getId(),username)
                || userRepo.existsByIdNotAndEmail(user.getId(),username))
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT);
        user.setName(fullName);
        user.setGender(gender);
        user.setEmail(email);
        user.setPhone(phone);
        user.setAddress(address);
        user.setUsername(username);
        userService.save(user);
    }

    @PutMapping(value = "/password", consumes = "multipart/form-data")
    public void updatePassword(
            @RequestParam("password") String password, jakarta.servlet.http.HttpServletResponse response){
        if (password.length()<8 || password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        User user = userService.findByUsername(auth.getName());
        user.setPassword(password);
        userService.update(user);
        cookies.setCookies(user,jwt.generateToken(user),response);
    }
}
