package com.jay2121js.learnspare.service;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.web.server.ResponseStatusException;

import com.jay2121js.learnspare.enums.Role;

import java.security.Principal;
import java.util.List;

import static org.springframework.http.HttpStatus.UNAUTHORIZED;

/** Scalar projection loaded for this request only. No JPA associations or cross-request role cache. */
public final class AccountPrincipal extends User {
    public final long id;
    public final Role role;
    public final String name, email, avatar;

    public AccountPrincipal(Long id, String username, String password, Role role, String name, String email, String avatar) {
        super(username,password,List.of(new SimpleGrantedAuthority("ROLE_"+role.name())));
        this.id=id;
        this.role=role;
        this.name=name;
        this.email=email;
        this.avatar=avatar;
    }

    public static AccountPrincipal of(Principal principal) {
        if (principal instanceof Authentication auth && auth.getPrincipal() instanceof AccountPrincipal account)
            return account;
        throw new ResponseStatusException(UNAUTHORIZED);
    }
}
