package com.jay2121js.learnspare.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.jay2121js.learnspare.dto.CourseDTO;
import com.jay2121js.learnspare.dto.CourseDetails;
import com.jay2121js.learnspare.entity.Course;
import com.jay2121js.learnspare.repository.CourseRepo;

import java.util.List;
import java.util.Optional;

@Service
public class CourseService {
    private CourseRepo courseRepo;
    @Autowired

    public CourseService(CourseRepo courseRepo) {
        this.courseRepo = courseRepo;
    }
    public void addCourse(Course course) {
        courseRepo.save(course);
    }
    public List<Course> getAllCourses() {
        return courseRepo.findAll();
    }
    public List<Course> getCourseByName(String courseName) {
        return courseRepo.findByCourseNameContaining(courseName);
    }
    @Transactional
    public Course getCourseById(Long courseId) {
        return  courseRepo.findCourseWithVideosById(courseId);
    }

    @Transactional(readOnly = true)
    public Optional<CourseDetails> getCourseDetails(Long courseId,Long uid) {
        return Optional.ofNullable(courseRepo.findCourseWithVideosById(courseId))
                                .flatMap(c -> {
                    boolean member=uid!=null && (courseRepo.isCourseOwnedByUser(uid,courseId) ||
                            courseRepo.isCourseEnrolledByUser(uid,courseId));
                    if(!member && !"PUBLISHED".equals(c.getPublication())) return Optional.empty();
                    return Optional.of(CourseDetails.from(c,member));
                });
    }

    public void save(Course course) {
        courseRepo.save(course);
    }
    @Transactional
    public void deleteCourseById(Long courseId) {
        courseRepo.deleteStudentCourseAssociations(courseId);
        courseRepo.hardDeleteById(courseId);
    }
    public List<CourseDTO> getLiteCourse() {
        return courseRepo.fetchCourseSummaries();
    }

    public Boolean isCourseOwnedByTeacher(Long teacherId, Long courseId) {
       return courseRepo.isCourseOwnedByUser(teacherId, courseId);

    }
    public Course getByVideoId(Long videoId) {
       return courseRepo.getCourseByVideosId(videoId);
    }

    public boolean isUserEnrolledInCourse(Long userId, Long courseId) {
        return courseRepo.isCourseEnrolledByUser(userId, courseId);
    }

    public List<Long> getEnrolledCourseIdsForCurrentUser(Long userId) {
        return courseRepo.findEnrolledCourseIdsByUser(userId);
    }
    public List<Long> getOwnedCourseIdsForCurrentUser(Long userId) {
        return courseRepo.findOwnedCourseIdsByUser(userId);
    }


    public List<Long> getEnrolledCourseIdsByUserId(Long userId) {
        return courseRepo.findEnrolledCourseIdsByUser(userId);
    }
}
