package com.jay2121js.learnspare.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.jay2121js.learnspare.entity.Student;
import com.jay2121js.learnspare.repository.StudentRepo;

import java.util.List;

@Service
public class StudentService {
    @Autowired
    private StudentRepo studentRepo;

    public List<Student> getAllStudent(){
        return studentRepo.findAll();
    }

    public Student getStudentByEmail(String email){
        return studentRepo.findByUsernameOrEmail(email);
    }

}
