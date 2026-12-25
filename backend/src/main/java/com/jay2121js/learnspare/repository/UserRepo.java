package com.jay2121js.learnspare.repository;

import jakarta.validation.constraints.Email;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import com.jay2121js.learnspare.dto.UserDTO;
import com.jay2121js.learnspare.entity.User;
import com.jay2121js.learnspare.service.AccountPrincipal;

import java.util.List;

@Repository
public interface UserRepo extends JpaRepository<User, Long> {
    @Query("""
        select new com.jay2121js.learnspare.service.AccountPrincipal(
            u.id,u.username,u.password,u.role,u.name,u.email,u.avatar)
        from User u where u.username=:identity or u.email=:identity
        """)
    AccountPrincipal credentials(String identity);

    @Query("""
        select new com.jay2121js.learnspare.service.AccountPrincipal(
            u.id,u.username,u.password,u.role,u.name,u.email,u.avatar)
        from User u where u.id=:id and u.sessionVersion=:version
        """)
    AccountPrincipal session(long id, int version);

    boolean existsByUsernameOrEmail(String username, String email);
    boolean existsByIdNotAndEmail(Long id, String email);
    boolean existsByIdNotAndUsername(Long id, String username);
    User findByUsername(String username);
    User findByUsernameOrEmail(String username, String email);

    @Query("SELECT new com.jay2121js.learnspare.dto.UserDTO(u.username, u.name, u.gender, u.email, u.phone, u.address) " +
            "FROM User u WHERE u.username = :username OR u.email = :email")
    UserDTO findLiteUserDetail(String username, String email);

    List<User> findByRole(String role);
    boolean deleteByUsername(String username);
    void deleteByEmail(String email);
    User findByEmail(@Email(message = "Invalid email format") String email);
}