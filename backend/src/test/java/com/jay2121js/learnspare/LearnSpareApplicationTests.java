package com.jay2121js.learnspare;

import jakarta.servlet.http.Cookie;

import org.springframework.test.context.bean.override.mockito.MockitoBean;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.jay2121js.learnspare.entity.Course;
import com.jay2121js.learnspare.repository.CourseRepo;
import com.jay2121js.learnspare.service.VideoService;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:learnspare;MODE=MySQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa", "spring.datasource.password="
})
@AutoConfigureMockMvc
@Transactional
class LearnSpareApplicationTests {
    @Autowired MockMvc mvc;
    @Autowired CourseRepo courses;
    @MockitoBean VideoService media;

    private Course publishExample() {
        Course course = new Course();
        course.setCourseName("Java basics");
        course.setTitle("Java collections");
        course.setCategory("Programming");
        course.setDifficultyLevel("Beginner");
        return courses.saveAndFlush(course);
    }

    private Cookie registerStudent() throws Exception {
        Cookie jwt = mvc.perform(post("/Public/register").contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"username":"student1","name":"Demo Student","email":"student@example.com",
                     "password":"test-pass-123","role":"STUDENT"}
                    """))
                .andExpect(status().isOk()).andExpect(cookie().httpOnly("jwt", true))
                .andReturn().getResponse().getCookie("jwt");
        assertThat(jwt).isNotNull();
        return jwt;
    }

    @Test
    void healthIsPublicAndStudentLibraryRequiresLogin() throws Exception {
        mvc.perform(get("/Public/health")).andExpect(status().isOk()).andExpect(content().string("OK"));
        mvc.perform(get("/Student/My-Courses")).andExpect(status().isUnauthorized());
    }

    @Test
    void catalogFiltersProduceCourseSummaries() throws Exception {
        publishExample();
        mvc.perform(get("/Public/FilteredCourses").param("category", "Programming")
                .param("difficulty", "Beginner").param("search", "collections"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content[0].title").value("Java collections"));
        mvc.perform(get("/Public/FilteredCourses").param("category", "Design"))
                .andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void repeatEnrolmentProducesOneLibraryEntry() throws Exception {
        Long id = publishExample().getCourseId();
        Cookie jwt = registerStudent();
        for (int i = 0; i < 2; i++) {
            mvc.perform(post("/Student/Enroll-In/{id}", id).cookie(jwt)).andExpect(status().isOk());
        }
        mvc.perform(get("/Student/My-Courses").cookie(jwt)).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].courseId").value(id.intValue()));
    }

    @Test
    void studentCannotDeleteAnotherCourseOrAccessStaffRoutes() throws Exception {
        Long id = publishExample().getCourseId();
        Cookie jwt = registerStudent();
        mvc.perform(delete("/Courses/delete/{id}", id).cookie(jwt)).andExpect(status().isForbidden());
        mvc.perform(get("/Instructor/My-Courses").cookie(jwt)).andExpect(status().isForbidden());
        mvc.perform(get("/Admin/Students").cookie(jwt)).andExpect(status().isForbidden());
        assertThat(courses.existsById(id)).isTrue();
    }

    @Test
    void teacherCanPublishACourseWithASearchableCategory() throws Exception {
        Cookie jwt = mvc.perform(post("/Public/register").contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"username":"teacher1","name":"Demo Teacher","email":"teacher@example.com",
                     "password":"test-pass-123","role":"TEACHER"}
                    """))
                .andExpect(status().isOk()).andReturn().getResponse().getCookie("jwt");
        assertThat(jwt).isNotNull();
        // Simulate the media provider while exercising the real controller and repository.
        when(media.uploadThumbnail(any(), any(Course.class))).thenAnswer(invocation -> {
            Course course = invocation.getArgument(1);
            course.setThumbnailUrl("https://example.com/cover.jpg");
            courses.saveAndFlush(course);
            return true;
        });
        mvc.perform(multipart("/Instructor/New-Course").file("file", new byte[] {1})
                .param("courseName", "Intro to Java").param("title", "Methods")
                .param("difficultyLevel", "Beginner").param("category", "Programming")
                .param("price", "0").cookie(jwt)).andExpect(status().isOk());
        mvc.perform(get("/Public/FilteredCourses").param("category", "Programming"))
                .andExpect(jsonPath("$.content[0].title").value("Methods"));
        mvc.perform(get("/Instructor/My-Courses").cookie(jwt))
                .andExpect(jsonPath("$[0].title").value("Methods"));
    }
}
