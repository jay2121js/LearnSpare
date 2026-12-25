package com.jay2121js.learnspare.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.jay2121js.learnspare.entity.Course;
import com.jay2121js.learnspare.entity.Student;
import com.jay2121js.learnspare.entity.Teacher;
import com.jay2121js.learnspare.repository.StudentRepo;
import com.jay2121js.learnspare.repository.TeacherRepo;

import java.util.List;

@Service
public class TeacherService {
    @Autowired
    private TeacherRepo teacherRepo;
    private CourseService courseService;
    public List<Teacher> getAllStudent(){
        return teacherRepo.findAll();
    }
    }
