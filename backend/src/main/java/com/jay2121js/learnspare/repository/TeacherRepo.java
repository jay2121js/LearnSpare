package com.jay2121js.learnspare.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.jay2121js.learnspare.entity.Teacher;

import java.util.List;

@Repository
public interface TeacherRepo extends JpaRepository<Teacher, Long> {
        void deleteByTeacherId(Long id);
}
