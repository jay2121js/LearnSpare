package com.jay2121js.learnspare.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import com.jay2121js.learnspare.entity.User;
import com.jay2121js.learnspare.repository.UserRepo;

@Service
public class StudentDetailsService implements UserDetailsService {
    @Autowired
    private UserRepo userRepo;
    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        var user=userRepo.credentials(username);
        if (user!=null) return user;
        throw new UsernameNotFoundException("User not found with username: " + username);
    }
}
