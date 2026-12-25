package com.jay2121js.learnspare.repository;

import jakarta.transaction.Transactional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.jay2121js.learnspare.dto.CourseDTO;
import com.jay2121js.learnspare.entity.Course;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.util.List;

@Repository
public interface CourseRepo extends JpaRepository<Course, Long> {

    @Query("select c from Course c where c.publication='PUBLISHED' and c.courseName like concat('%',:courseName,'%')")
    List<Course> findByCourseNameContaining(String courseName);

    @Query("SELECT new com.jay2121js.learnspare.dto.CourseDTO(" +
            "c.courseId, c.title, c.thumbnailUrl, c.difficultyLevel, c.price, " +
            "c.lessonCount, c.duration, c.category, c.createdAt, c.teacherName) " +
            "FROM Course c WHERE c.publication='PUBLISHED'")
    List<CourseDTO> fetchCourseSummaries();

    @Query("SELECT new com.jay2121js.learnspare.dto.CourseDTO(" +
            "c.courseId, c.title, c.thumbnailUrl, c.difficultyLevel, c.price, " +
            "c.lessonCount, c.duration) " +
            "FROM Student s JOIN s.courses c " +
            "WHERE s.user.id = :userId")
    List<CourseDTO> findEnrolledCoursesByUserId(@Param("userId") Long userId);

    @Query("SELECT new com.jay2121js.learnspare.dto.CourseDTO(" +
            "c.courseId, c.title, c.thumbnailUrl, c.difficultyLevel, c.price, " +
            "c.lessonCount, c.duration) " +
            "FROM Teacher s JOIN s.courses c " +
            "WHERE s.user.id = :userId")
    List<CourseDTO> findOwnedCoursesByUserIdLite(@Param("userId") Long userId);

    @Query("""
      SELECT COUNT(c) > 0
        FROM Student s
        JOIN s.courses c
       WHERE s.user.id    = :userId
         AND c.courseId   = :courseId
    """)
    boolean isCourseEnrolledByUser(
            @Param("userId")   Long userId,
            @Param("courseId") Long courseId
    );

    @Query("""
  SELECT c.courseId
    FROM Student s
    JOIN s.courses c
   WHERE s.user.id = :userId
""")
    List<Long> findEnrolledCourseIdsByUser(
            @Param("userId") Long userId
    );

    @Query("""
    SELECT c.courseId
    FROM Teacher t
    JOIN t.courses c
    WHERE t.user.id = :userId
""")
    List<Long> findOwnedCourseIdsByUser(@Param("userId") Long userId);

    @Query("""
      SELECT COUNT(c) > 0
        FROM Course c
       WHERE c.courseId = :courseId
         AND c.instructor.user.id = :userId
    """)
    boolean isCourseOwnedByUser(
            @Param("userId")   Long userId,
            @Param("courseId") Long courseId
    );

    @Modifying
    @Transactional
    @Query(value = "DELETE FROM student_courses WHERE course_id = :courseId", nativeQuery = true)
    void deleteStudentCourseAssociations(@Param("courseId") Long courseId);

    @Modifying
    @Transactional
    @Query(value = "DELETE FROM courses WHERE courseId = :courseId", nativeQuery = true)
    void hardDeleteById(@Param("courseId") Long courseId);

    Course getCourseByVideosId(Long videosId);

    @Query("""
    SELECT new com.jay2121js.learnspare.dto.CourseDTO(
        c.courseId, c.title, c.thumbnailUrl, c.difficultyLevel, c.price, c.lessonCount, c.duration
    )
    FROM Course c
    WHERE
        c.publication='PUBLISHED' AND (:category IS NULL OR c.category = :category)
        AND (:difficulty IS NULL OR c.difficultyLevel = :difficulty)
        AND (
            :search IS NULL OR LOWER(c.title) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(c.description) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(c.courseName) LIKE LOWER(CONCAT('%', :search, '%'))
        )
""")
    Page<CourseDTO> findBestCoursesByFiltersDTO(
            @Param("category") String category,
            @Param("difficulty") String difficulty,
            @Param("search") String search,
            Pageable pageable
    );

    @EntityGraph(attributePaths = {"videos"})
    @Query("SELECT c FROM Course c WHERE c.courseId = :courseId")
    Course findCourseWithVideosById(@Param("courseId") Long courseId);
}