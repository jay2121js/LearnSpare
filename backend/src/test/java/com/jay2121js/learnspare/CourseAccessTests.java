package com.jay2121js.learnspare;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import com.jay2121js.learnspare.entity.Course;
import com.jay2121js.learnspare.entity.Video;
import com.jay2121js.learnspare.repository.CourseRepo;
import com.jay2121js.learnspare.repository.UserRepo;

import java.util.ArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

// Each HTTP request needs its own persistence context. A test-wide transaction masks detached entities.
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:access;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.jpa.open-in-view=false",
        "app.video-check-ms=600000",
        "spring.mvc.pathmatch.matching-strategy=ant_path_matcher",
        "app.limits.auth=100"
})
@AutoConfigureMockMvc
class CourseAccessTests {
    private static final String ORIGIN = "http://localhost:3000";
    @Autowired MockMvc mvc;
    @Autowired CourseRepo courses;
    @Autowired UserRepo users;

    private Course example() {
        Course course = new Course();
        course.setCategory("Engineering");
        course.setTitle("Collections");
        course.setCourseName("Java");
        course.setVideos(new ArrayList<>());
        Video lesson = new Video();
        lesson.setTitle("Sets");
        lesson.setHlsUrl("https://example.test/sets.m3u8");
        lesson.setCourse(course);
        course.getVideos().add(lesson);
        return course;
    }

    private Cookie register(String name, String role) throws Exception {
        return mvc.perform(post("/Public/register").header(HttpHeaders.ORIGIN, ORIGIN)
                        .contentType(MediaType.APPLICATION_JSON).content("""
                            {"username":"%s","email":"%s@example.test","role":"%s",
                             "password":"test-pass-123","name":"Test User"}
                            """.formatted(name, name, role)))
                .andExpect(status().isOk()).andExpect(cookie().httpOnly("jwt", true))
                .andReturn().getResponse().getCookie("jwt");
    }

    @Test
    @ExtendWith(OutputCaptureExtension.class)
    void detachedCourseCanBeLoggedAndSerialized(CapturedOutput output) throws Exception {
        Long id = courses.saveAndFlush(example()).getCourseId();
        mvc.perform(get("/Public/course/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.courseId").value(id.intValue()))
                .andExpect(jsonPath("$.courseName").value("Java"))
                .andExpect(jsonPath("$.videos[0].title").value("Sets"))
                .andExpect(jsonPath("$.videos[0].id").isNumber())
                .andExpect(jsonPath("$.videos[0].course").doesNotExist())
                .andExpect(jsonPath("$.students").doesNotExist())
                .andExpect(jsonPath("$.instructor").doesNotExist());
        assertThat(output.getAll()).doesNotContain("LazyInitializationException", "StackOverflowError");
    }

    @Test
    void registrationAndLoginSetLocalCookiesAndLogoutClearsThem() throws Exception {
        Cookie registered = register("local", "STUDENT");
        assertThat(registered.getSecure()).isFalse();
        assertThat(registered.getAttribute("SameSite")).isEqualTo("Lax");
        mvc.perform(post("/Public/login").header(HttpHeaders.ORIGIN, ORIGIN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"local@example.test\",\"password\":\"test-pass-123\"}"))
                .andExpect(status().isOk()).andExpect(cookie().secure("jwt", false))
                .andExpect(cookie().httpOnly("jwt", true))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ORIGIN))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));
        mvc.perform(post("/Public/logout").cookie(registered)).andExpect(status().isOk())
                .andExpect(cookie().maxAge("jwt", 0)).andExpect(cookie().maxAge("user", 0))
                .andExpect(cookie().attribute("jwt", "SameSite", "Lax"));
    }

    @Test
    void httpsAndRemoteBackendsKeepSecureCookies() throws Exception {
        register("remote", "STUDENT");
        mvc.perform(post("https://api.example.test/Public/login").secure(true)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"remote\",\"password\":\"test-pass-123\"}"))
                .andExpect(status().isOk()).andExpect(cookie().secure("jwt", true))
                .andExpect(cookie().httpOnly("jwt", true))
                .andExpect(cookie().attribute("jwt", "SameSite", "None"));
        mvc.perform(post("http://api.example.test/Public/logout"))
                .andExpect(cookie().secure("jwt", true))
                .andExpect(cookie().attribute("jwt", "SameSite", "None"))
                .andExpect(cookie().maxAge("jwt", 0));
    }

    @Test
    void missingOrInvalidSessionCannotReadPersonalDataOrEnroll() throws Exception {
        Long id = courses.saveAndFlush(example()).getCourseId();
        for (String path : new String[]{"/Public/enrolled-ids", "/Public/owned-ids",
                "/Public/is-enrolled/" + id, "/Public/session"}) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
        }
        mvc.perform(post("/Student/Enroll-In/{id}", id)).andExpect(status().isUnauthorized());
        mvc.perform(post("/Student/Enroll-In/{id}", id).cookie(new Cookie("jwt", "invalid")))
                .andExpect(status().isUnauthorized());
        assertThat(courses.findById(id).orElseThrow().getEnrolledUsers()).isZero();
    }

    @Test
    void enrollmentPersistsOnceAcrossRequestsAndIsPrivate() throws Exception {
        Cookie learner = register("learner", "STUDENT");
        Cookie teacher = register("author", "TEACHER");
        Course course = example();
        course.setInstructor(users.findByUsername("author").getTeacher());
        Long id = courses.saveAndFlush(course).getCourseId();
        mvc.perform(get("/Public/session").cookie(learner)).andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("learner@example.test"));
        mvc.perform(get("/Public/AuthCourseInstructor").param("id", id.toString()).cookie(teacher))
                .andExpect(content().string("true"));
        mvc.perform(get("/Public/AuthCourseInstructor").param("id", id.toString())
                        .param("username", "author@example.test").cookie(learner))
                .andExpect(content().string("false"));
        mvc.perform(get("/Public/owned-ids").cookie(teacher)).andExpect(status().isOk())
                .andExpect(jsonPath("$[0]").value(id.intValue()));
        mvc.perform(get("/Public/owned-ids").cookie(learner)).andExpect(content().json("[]"));
        mvc.perform(get("/Public/is-enrolled/{id}", id).cookie(learner)).andExpect(content().string("false"));
        for (int i = 0; i < 2; i++) {
            mvc.perform(post("/Student/Enroll-In/{id}", id).cookie(learner).header(HttpHeaders.ORIGIN, ORIGIN))
                    .andExpect(status().isOk());
        }
        mvc.perform(get("/Public/is-enrolled/{id}", id).cookie(learner)).andExpect(content().string("true"));
        mvc.perform(get("/Public/enrolled-ids").cookie(learner)).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0]").value(id.intValue()));
        mvc.perform(get("/Public/enrolled-ids").cookie(teacher)).andExpect(content().json("[]"));
        mvc.perform(get("/Student/My-Courses").cookie(learner)).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get("/Video/Cid/{id}", id).cookie(learner))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].title").value("Sets"));
        mvc.perform(get("/Student/play/{id}", course.getVideos().get(0).getId()).cookie(learner))
                .andExpect(status().isOk()).andExpect(content().string("https://example.test/sets.m3u8"));
        assertThat(courses.findById(id).orElseThrow().getEnrolledUsers()).isEqualTo(1);
    }

    @Test
    void missingCourseDoesNotPretendToSucceed() throws Exception {
        Cookie learner = register("missing", "STUDENT");
        mvc.perform(get("/Public/course/999999")).andExpect(status().isNotFound());
        mvc.perform(post("/Student/Enroll-In/999999").cookie(learner)).andExpect(status().isNotFound());
    }

    @Test
    void staleIdentityIsAnonymousAndBearerSessionsUseTheSamePrincipal() throws Exception {
        Cookie token = register("former", "STUDENT");
        mvc.perform(get("/Public/session").header(HttpHeaders.AUTHORIZATION, "Bearer " + token.getValue()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.email").value("former@example.test"));
        users.delete(users.findByUsername("former"));
        mvc.perform(get("/Public/session").cookie(token)).andExpect(status().isUnauthorized());
        mvc.perform(get("/Public/all/Course").cookie(token)).andExpect(status().isOk());
    }

    @Test
    void enrollmentPreflightAllowsOnlyTheConfiguredBrowserOrigin() throws Exception {
        mvc.perform(options("/Student/Enroll-In/1").header(HttpHeaders.ORIGIN, ORIGIN)
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ORIGIN))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));
        mvc.perform(options("/Student/Enroll-In/1").header(HttpHeaders.ORIGIN, "https://other.example.test")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }

    @Test
    void learningDataAndRostersAreScopedToTheirOwners() throws Exception {
        Cookie student = register("studying","STUDENT");
        Cookie teacher = register("mentor","TEACHER");
        Cookie other = register("othermentor","TEACHER");
        Course c = example();
        c.setInstructor(users.findByUsername("mentor").getTeacher());
        c = courses.saveAndFlush(c);
        long id = c.getCourseId();
        long video = c.getVideos().get(0).getId();
        long uid = users.findByUsername("studying").getId();
        String roster = "/Instructor/teaching/"+id+"/students";
        String path = "/User/study/"+uid;
        String body = "{\"courseId\":"+id+",\"videoId\":"+video+",\"seconds\":2,";
        String progress = body+"\"kind\":\"POSITION\",\"completed\":true}";
        String note = body+"\"kind\":\"NOTE\",\"noteId\":\"abc\",\"text\":\"personal\"}";
        String add = "{\"username\":\"studying\"}";
        mvc.perform(get("/User/study")).andExpect(status().is4xxClientError());
        mvc.perform(put(path).cookie(student).contentType(MediaType.APPLICATION_JSON).content(progress))
                .andExpect(status().isForbidden());
        mvc.perform(put(path).cookie(other).contentType(MediaType.APPLICATION_JSON).content(note))
                .andExpect(status().isConflict());
        mvc.perform(get(roster).cookie(other)).andExpect(status().isForbidden());
        mvc.perform(get(roster).cookie(student)).andExpect(status().isForbidden());
        mvc.perform(post(roster).cookie(other).contentType(MediaType.APPLICATION_JSON).content(add))
                .andExpect(status().isForbidden());
        mvc.perform(post(roster).cookie(teacher).contentType(MediaType.APPLICATION_JSON).content(add))
                .andExpect(status().isNoContent());
        mvc.perform(post(roster).cookie(teacher).contentType(MediaType.APPLICATION_JSON).content(add))
                .andExpect(status().isConflict());
        for (String payload : new String[]{body+"\"kind\":\"SAVE\"}",progress,note,note,body+"\"kind\":\"POSITION\"}"}) {
            mvc.perform(put(path).cookie(student).contentType(MediaType.APPLICATION_JSON).content(payload))
                    .andExpect(status().isNoContent());
        }
        mvc.perform(get("/User/study").cookie(student)).andExpect(status().isOk())
                .andExpect(jsonPath("$.saved[0]").value((int)id))
                .andExpect(jsonPath("$.notes.length()").value(1))
                .andExpect(jsonPath("$.notes[0].text").value("personal"))
                .andExpect(jsonPath("$.progress[0].completed").value(true))
                .andExpect(jsonPath("$.progress[0].seconds").value(2));
        mvc.perform(get("/User/study").cookie(teacher)).andExpect(jsonPath("$.notes").isEmpty());
        mvc.perform(get("/Instructor/teaching").cookie(teacher)).andExpect(status().isOk())
                .andExpect(jsonPath("$.students").value(1))
                .andExpect(jsonPath("$.courses[0].completed").value(1));
        mvc.perform(get(roster).cookie(teacher)).andExpect(jsonPath("$[0].completed").value(1))
                .andExpect(jsonPath("$[0].notes").doesNotExist());
        for (String payload : new String[]{body+"\"kind\":\"UNSAVE\"}",body+"\"kind\":\"REMOVE_NOTE\",\"noteId\":\"abc\"}"}) {
            mvc.perform(put(path).cookie(student).contentType(MediaType.APPLICATION_JSON).content(payload))
                    .andExpect(status().isNoContent());
        }
        mvc.perform(get("/User/study").cookie(student)).andExpect(jsonPath("$.saved").isEmpty())
                .andExpect(jsonPath("$.notes").isEmpty());
        long sid = users.findByUsername("studying").getStudent().getId();
        mvc.perform(delete(roster+"/"+sid).cookie(other)).andExpect(status().isForbidden());
        mvc.perform(delete(roster+"/"+sid).cookie(teacher)).andExpect(status().isNoContent());
        mvc.perform(get("/Public/is-enrolled/"+id).cookie(student)).andExpect(content().string("false"));
        mvc.perform(get("/Instructor/teaching").cookie(teacher)).andExpect(jsonPath("$.students").value(0));
        mvc.perform(put(path).cookie(student).contentType(MediaType.APPLICATION_JSON).content(note))
                .andExpect(status().isForbidden());
    }

    @Test
    void deletedCourseCleansUpStudyRowsAndMismatchedLessonsAreRejected() throws Exception {
        Cookie owner = register("courseowner","TEACHER");
        Course c = example();
        c.setInstructor(users.findByUsername("courseowner").getTeacher());
        c = courses.saveAndFlush(c);
        long vid = c.getVideos().get(0).getId();
        long id = c.getCourseId();
        String path = "/User/study/"+users.findByUsername("courseowner").getId();
        String row = "{\"courseId\":"+id+",\"videoId\":"+vid+",";
        mvc.perform(put(path).cookie(owner).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"courseId\":"+(id+10000)+",\"videoId\":"+vid+",\"kind\":\"POSITION\"}"))
                .andExpect(status().isNotFound());
        for(String op : new String[]{"\"kind\":\"POSITION\",\"seconds\":4","\"kind\":\"SAVE\"",
                "\"kind\":\"NOTE\",\"noteId\":\"my-note\",\"text\":\"Review this\""}) {
            mvc.perform(put(path).cookie(owner).contentType(MediaType.APPLICATION_JSON).content(row+op+"}"))
                    .andExpect(status().isNoContent());
        }
        mvc.perform(delete("/Courses/delete/"+id).cookie(owner)).andExpect(status().isOk());
        mvc.perform(get("/User/study").cookie(owner)).andExpect(jsonPath("$.progress").isEmpty())
                .andExpect(jsonPath("$.notes").isEmpty()).andExpect(jsonPath("$.saved").isEmpty());
    }

    @Autowired org.springframework.jdbc.core.JdbcTemplate db;
    @Autowired com.jay2121js.learnspare.service.VideoDelivery delivery;
    @org.springframework.test.context.bean.override.mockito.MockitoBean
    com.jay2121js.learnspare.service.PlaybackProbe probe;

    @Test
    @org.springframework.transaction.annotation.Transactional
    void reviewSummaryIncludesRatingsOutsideTheLatestTen() throws Exception {
        long course=courses.saveAndFlush(example()).getCourseId();
        for (int i=0;i<12;i++) {
            String username="reviewer"+i;
            db.update("insert into users(username,password,role,name) values(?,?,'STUDENT',?)",
                    username,"unused",username);
            db.update("""
                insert into course_reviews(course_id,user_id,stars,feedback,updated_ms)
                select ?,id,?,?,? from users where username=?
                """,course,i<2?2:5,"Comment "+i,i+1,username);
        }
        mvc.perform(get("/Public/reviews/"+course)).andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(12)).andExpect(jsonPath("$.average").value(4.5))
                .andExpect(jsonPath("$.distribution[1]").value(2)).andExpect(jsonPath("$.distribution[4]").value(10))
                .andExpect(jsonPath("$.entries.length()").value(10))
                .andExpect(jsonPath("$.entries[0].feedback").value("Comment 11"))
                .andExpect(jsonPath("$.entries[9].feedback").value("Comment 2"))
                .andExpect(jsonPath("$.entries[0].userId").doesNotExist());
    }

    private String inbox(String username) {
        return "/User/notifications/"+users.findByUsername(username).getId();
    }

    @Test
    void inboxIsPrivateAndCompletionIsNotRepeatedByAutosave() throws Exception {
        Cookie teacher=register("notifymentor","TEACHER");
        Cookie student=register("notifystudent","STUDENT");
        Cookie other=register("notifyother","TEACHER");
        Course c=example();
        c.setInstructor(users.findByUsername("notifymentor").getTeacher());
        c=courses.saveAndFlush(c);
        long course=c.getCourseId(), video=c.getVideos().get(0).getId();
        String mine=inbox("notifystudent"), theirs=inbox("notifymentor");
        String announce="/Instructor/teaching/"+course+"/announcements";
        String text="{\"message\":\"Class starts tomorrow\"}";
        mvc.perform(get(mine)).andExpect(status().isUnauthorized());
        mvc.perform(get(mine+"/stream").cookie(other)).andExpect(status().isForbidden());
        mvc.perform(post(announce).cookie(other).contentType(MediaType.APPLICATION_JSON).content(text))
                .andExpect(status().isForbidden());
        mvc.perform(post(announce).cookie(teacher).contentType(MediaType.APPLICATION_JSON).content("{\"message\":\" \"}"))
                .andExpect(status().isBadRequest());
        for(int i=0;i<2;i++) mvc.perform(post("/Student/Enroll-In/"+course).cookie(student)).andExpect(status().isOk());
        mvc.perform(get(theirs).cookie(teacher)).andExpect(jsonPath("$.unread").value(1))
                .andExpect(jsonPath("$.items[0].kind").value("ENROLLMENT"));
        mvc.perform(post(announce).cookie(teacher).contentType(MediaType.APPLICATION_JSON).content(text))
                .andExpect(status().isOk()).andExpect(content().string("1"));
        long uid=users.findByUsername("notifystudent").getId();
        String progress="{\"kind\":\"POSITION\",\"courseId\":"+course+",\"videoId\":"+video+",\"completed\":true}";
        for(int i=0;i<2;i++) mvc.perform(put("/User/study/"+uid).cookie(student)
                .contentType(MediaType.APPLICATION_JSON).content(progress)).andExpect(status().isNoContent());
        mvc.perform(get(theirs).cookie(teacher)).andExpect(jsonPath("$.unread").value(2))
                .andExpect(jsonPath("$.items[0].kind").value("STUDENT_COMPLETED"));
        mvc.perform(get(mine).cookie(other)).andExpect(status().isForbidden());
        long id=db.queryForObject("select max(id) from notifications where user_id=?",Long.class,uid);
        mvc.perform(put(mine+"/read").cookie(other)).andExpect(status().isForbidden());
        mvc.perform(delete(theirs+"/"+id).cookie(teacher)).andExpect(status().isNoContent());
        mvc.perform(get(mine).cookie(student)).andExpect(jsonPath("$.unread").value(2))
                .andExpect(jsonPath("$.items[0].kind").value("COMPLETED"))
                .andExpect(jsonPath("$.items[1].kind").value("ANNOUNCEMENT"));
        mvc.perform(put(mine+"/"+id+"/read").cookie(student)).andExpect(status().isNoContent());
        mvc.perform(get(mine+"?unread=true").cookie(student)).andExpect(jsonPath("$.items.length()").value(1));
        mvc.perform(put(mine+"/read").cookie(student)).andExpect(status().isNoContent());
        mvc.perform(delete(mine+"/"+id).cookie(student)).andExpect(status().isNoContent());
        mvc.perform(get(mine).cookie(student)).andExpect(jsonPath("$.unread").value(0))
                .andExpect(jsonPath("$.items.length()").value(1));
    }

    @Test
    void onlyPlayableMediaIsAnnouncedAndRetriesDoNotDuplicateIt() throws Exception {
        Cookie teacher=register("videoauthor","TEACHER");
        Cookie student=register("videostudent","STUDENT");
        Cookie outside=register("outsider","STUDENT");
        Course c=example();
        c.setInstructor(users.findByUsername("videoauthor").getTeacher());
        var v=c.getVideos().get(0);
        v.setVideoPublicId("asset-one");
        v.setDeliveryState("PROCESSING");
        v.setRetryAt(0L);
        v.setChecks(11);
        c=courses.saveAndFlush(c);
        String mine=inbox("videostudent"), owner=inbox("videoauthor");
        mvc.perform(post("/Instructor/teaching/"+c.getCourseId()+"/students").cookie(teacher)
                .contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"videostudent\"}"))
                .andExpect(status().isNoContent());
        mvc.perform(post("/webhook/cloudinary").contentType(MediaType.APPLICATION_JSON)
                .content("{\"public_id\":\"asset-one\"}")).andExpect(status().isBadRequest());
        mvc.perform(post("/webhook/cloudinary").header("X-Cld-Timestamp",""+(System.currentTimeMillis()/1000))
                .header("X-Cld-Signature","invalid").contentType(MediaType.APPLICATION_JSON)
                .content("{\"public_id\":\"asset-one\"}")).andExpect(status().isForbidden());
        delivery.checkDue();
        mvc.perform(get(mine).cookie(student)).andExpect(jsonPath("$.unread").value(1))
                .andExpect(jsonPath("$.items[0].kind").value("ADDED"));
        mvc.perform(get(owner).cookie(teacher)).andExpect(jsonPath("$.items[0].kind").value("VIDEO_FAILED"));
        org.mockito.Mockito.when(probe.available(v.getHlsUrl(),true)).thenReturn(true);
        for(int i=0;i<2;i++) {
            delivery.expedite("asset-one");
            delivery.checkDue();
        }
        mvc.perform(get(mine).cookie(student)).andExpect(jsonPath("$.unread").value(2))
                .andExpect(jsonPath("$.items[0].kind").value("LESSON_NEW"))
                .andExpect(jsonPath("$.items[0].videoId").value(v.getId().intValue()));
        mvc.perform(get(owner).cookie(teacher)).andExpect(jsonPath("$.unread").value(3))
                .andExpect(jsonPath("$.items[0].kind").value("VIDEO_READY"));
        mvc.perform(get(inbox("outsider")).cookie(outside)).andExpect(jsonPath("$.unread").value(0));
        mvc.perform(get("/Public/course/"+c.getCourseId())).andExpect(jsonPath("$.videos[0].hslReady").value(true));
    }

    @Test
    void replacementKeepsOriginalUntilNewPlaybackIsAvailable() throws Exception {
        Cookie teacher=register("replaceteacher","TEACHER");
        Cookie student=register("replacestudent","STUDENT");
        Course c=example();
        c.setInstructor(users.findByUsername("replaceteacher").getTeacher());
        var v=c.getVideos().get(0);
        v.setHslReady(true);
        v.setPendingPublicId("replacement");
        v.setPendingHls("https://example.test/replacement.m3u8");
        v.setPendingDuration(42f);
        v.setDeliveryState("REPLACING");
        v.setRetryAt(0L);
        v.setChecks(0);
        c=courses.saveAndFlush(c);
        mvc.perform(post("/Student/Enroll-In/"+c.getCourseId()).cookie(student)).andExpect(status().isOk());
        delivery.checkDue();
        mvc.perform(get("/Public/course/"+c.getCourseId()).cookie(teacher))
                .andExpect(jsonPath("$.videos[0].hlsUrl").value(v.getHlsUrl()))
                .andExpect(jsonPath("$.videos[0].hslReady").value(true));
        mvc.perform(get(inbox("replacestudent")).cookie(student)).andExpect(jsonPath("$.unread").value(0));
        org.mockito.Mockito.when(probe.available(v.getPendingHls(),true)).thenReturn(true);
        delivery.expedite("replacement");
        delivery.checkDue();
        mvc.perform(get("/Public/course/"+c.getCourseId()).cookie(teacher))
                .andExpect(jsonPath("$.videos[0].hlsUrl").value(v.getPendingHls()))
                .andExpect(jsonPath("$.videos[0].deliveryState").value("READY"));
        mvc.perform(get(inbox("replacestudent")).cookie(student)).andExpect(jsonPath("$.unread").value(1))
                .andExpect(jsonPath("$.items[0].kind").value("LESSON_UPDATED"));
        mvc.perform(get(inbox("replaceteacher")).cookie(teacher))
                .andExpect(jsonPath("$.items[0].kind").value("VIDEO_READY"));
    }

    @Test
    void discoveryIsBoundedAndRespectsMembershipAndFilters() throws Exception {
        Cookie teacher=register("fastauthor","TEACHER");
        Cookie student=register("fastlearner","STUDENT");
        var owner=users.findByUsername("fastauthor").getTeacher();
        long first=0;
        for (int i=0;i<15;i++) {
            var c=example();
            c.setTitle("Performance sample "+i);
            c.setDifficultyLevel("Advanced");
            c.setInstructor(owner);
            long id=courses.saveAndFlush(c).getCourseId();
            if(i==0) first=id;
        }
        mvc.perform(get("/Public/discover").param("level","Advanced"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.courses.length()").value(8))
                .andExpect(jsonPath("$.learning.length()").value(0));
        mvc.perform(get("/Public/discover").cookie(teacher))
                .andExpect(jsonPath("$.teaching.length()").value(4));
        mvc.perform(post("/Student/Enroll-In/"+first).cookie(student)).andExpect(status().isOk());
        mvc.perform(get("/Public/discover").param("level","Advanced").cookie(student))
                .andExpect(jsonPath("$.learning[0].courseId").value((int)first))
                .andExpect(jsonPath("$.courses[?(@.courseId=="+first+")]").isEmpty());
        mvc.perform(get("/Public/browse").param("search","Performance sample").param("sort","Newest")
                .param("cost","Free").param("page","1")).andExpect(status().isOk())
                .andExpect(jsonPath("$.totalPages").value(2)).andExpect(jsonPath("$.content.length()").value(3));
        mvc.perform(get("/Public/browse").param("suggest","true").param("search","Performance sample"))
                .andExpect(jsonPath("$.content.length()").value(6));
        mvc.perform(get("/Public/cards").param("ids",String.valueOf(first)))
                .andExpect(jsonPath("$[0].courseId").value((int)first));
        String summary=inbox("fastauthor")+"/summary";
        mvc.perform(get(summary).cookie(student)).andExpect(status().isForbidden());
        mvc.perform(get(summary).cookie(teacher)).andExpect(jsonPath("$.unread").value(1))
                .andExpect(jsonPath("$.changes[0].kind").value("ENROLLMENT"))
                .andExpect(jsonPath("$.changes[0].message").doesNotExist());
    }

    @Test void academyChecksOwnershipGradesAndCertificates() throws Exception {
        var teacher=register("quizteacher","TEACHER");
        var student=register("quizstudent","STUDENT");
        var stranger=register("quizoutsider","TEACHER");
        var c=example();
        c.setInstructor(users.findByUsername("quizteacher").getTeacher());
        c=courses.saveAndFlush(c);
        long id=c.getCourseId(), v=c.getVideos().get(0).getId();
        long uid=users.findByUsername("quizstudent").getId();
        String academy="/User/academy/"+id, editor="/Instructor/academy/"+id;
        var json=MediaType.APPLICATION_JSON;
        String exam="""
            {"revision":0,"passMark":70,"questions":[{"prompt":"Which is unique?","options":["List","Set"],"correct":1}]}
            """;
        mvc.perform(get("/Public/course/"+id)).andExpect(jsonPath("$.videos[0].hlsUrl").doesNotExist());
        mvc.perform(get("/User/media/"+v).cookie(stranger)).andExpect(status().isForbidden());
        mvc.perform(post("/Public/courses").cookie(teacher).contentType(json).content("[]")).andExpect(status().isForbidden());
        mvc.perform(put(editor+"/publication?state=DRAFT").cookie(teacher)).andExpect(status().isOk());
        mvc.perform(get("/Public/course/"+id)).andExpect(status().isNotFound());
        mvc.perform(post("/Student/Enroll-In/"+id).cookie(student)).andExpect(status().isForbidden());
        mvc.perform(put(editor+"/publication?state=PUBLISHED").cookie(teacher)).andExpect(status().isOk());
        mvc.perform(post("/Student/Enroll-In/"+id).cookie(student)).andExpect(status().isOk());
        mvc.perform(put(editor+"/exam").cookie(stranger).contentType(json).content(exam)).andExpect(status().isForbidden());
        mvc.perform(put(editor+"/exam").cookie(teacher).contentType(json).content(exam)).andExpect(content().string("1"));
        mvc.perform(put(editor+"/exam").cookie(teacher).contentType(json).content(exam)).andExpect(status().isConflict());
        mvc.perform(get(academy).cookie(student)).andExpect(status().isOk()).andExpect(jsonPath("$.questions[0].correct").doesNotExist());
        mvc.perform(get(academy).cookie(stranger)).andExpect(status().isForbidden());
        mvc.perform(post(academy+"/attempts").cookie(student).contentType(json).content("{\"revision\":1,\"answers\":[0]}"))
                .andExpect(jsonPath("$.passed").value(false));
        mvc.perform(put("/User/study/"+uid).cookie(student).contentType(json).content(
                "{\"kind\":\"POSITION\",\"courseId\":"+id+",\"videoId\":"+v+",\"completed\":true}")).andExpect(status().isNoContent());
        mvc.perform(post(academy+"/certificate").cookie(student)).andExpect(status().isConflict());
        mvc.perform(post(academy+"/attempts").cookie(student).contentType(json).content("{\"revision\":1,\"answers\":[1]}"))
                .andExpect(jsonPath("$.score").value(100));
        for(int i=0;i<2;i++) mvc.perform(post(academy+"/certificate").cookie(student))
                .andExpect(status().isOk()).andExpect(jsonPath("$.score").value(100));
        String code=db.queryForObject("select code from certificates where course_id=?",String.class,id);
        mvc.perform(get("/Public/certificates/"+code)).andExpect(jsonPath("$.course").value("Collections"))
                .andExpect(jsonPath("$.email").doesNotExist());
        mvc.perform(get("/Instructor/teaching/"+id+"/insights").cookie(stranger)).andExpect(status().isForbidden());
        mvc.perform(get("/Instructor/teaching/"+id+"/insights").cookie(teacher))
                .andExpect(jsonPath("$.assessment.passed").value(1)).andExpect(jsonPath("$.lessons[0].completed").value(1))
                .andExpect(jsonPath("$.certificates").value(1));
        mvc.perform(get(academy+"/review").cookie(student)).andExpect(status().isNoContent());
        mvc.perform(get(academy+"/review").cookie(stranger)).andExpect(status().isForbidden());
        mvc.perform(put(academy+"/review").cookie(student).contentType(json).content("{\"stars\":0,\"feedback\":\"Helpful\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(put(academy+"/review").cookie(student).contentType(json).content("{\"stars\":5,\"feedback\":\"Helpful\"}"))
                .andExpect(status().isOk());
        mvc.perform(get("/Public/reviews/"+id)).andExpect(jsonPath("$.total").value(1));
        mvc.perform(get(academy+"/review").cookie(student)).andExpect(jsonPath("$.feedback").value("Helpful"));
        mvc.perform(put(academy+"/review").cookie(student).contentType(json).content("{\"stars\":4,\"feedback\":\" Clear examples \"}"))
                .andExpect(status().isOk());
        mvc.perform(get("/Public/reviews/"+id)).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.average").value(4.0)).andExpect(jsonPath("$.distribution[3]").value(1))
                .andExpect(jsonPath("$.distribution[4]").value(0)).andExpect(jsonPath("$.entries[0].updatedMs").isNumber())
                .andExpect(jsonPath("$.entries[0].feedback").value("Clear examples"));
        mvc.perform(get("/Public/cards").param("ids",String.valueOf(id)))
                .andExpect(jsonPath("$[0].ratingCount").value(1)).andExpect(jsonPath("$[0].rating").value(4.0));
        mvc.perform(multipart(org.springframework.http.HttpMethod.PUT,editor+"/files/"+v).file("file","%PDF-1.7".getBytes())
                .param("label","Worksheet").cookie(teacher)).andExpect(status().isOk());
        mvc.perform(get(academy+"/files/"+v).cookie(stranger)).andExpect(status().isForbidden());
        mvc.perform(get(academy+"/files/"+v).cookie(student)).andExpect(content().bytes("%PDF-1.7".getBytes()));
    }

    @Test void changingPasswordReplacesOnlyTheCurrentSessionCookie() throws Exception {
        var original = register("session-change","STUDENT");
        var replacement = mvc.perform(multipart(org.springframework.http.HttpMethod.PUT,"/User/password")
                .param("password","another-safe-password").cookie(original))
                .andExpect(status().isOk()).andReturn().getResponse().getCookie("jwt");
        mvc.perform(get("/Public/session").cookie(original)).andExpect(status().isUnauthorized());
        mvc.perform(get("/Public/session").cookie(replacement)).andExpect(status().isOk());
    }

    @Test void operationalAccessAndRateLimits() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/actuator/prometheus")).andExpect(status().is4xxClientError());
        mvc.perform(post("/Public/logout").header("Origin","https://other.example")).andExpect(status().isForbidden());
        boolean limited=false;
        for(int i=0;i<202;i++) {
            var result=mvc.perform(post("/Public/login").with(r->{r.setRemoteAddr("192.0.2.44");return r;})
                    .contentType(MediaType.APPLICATION_JSON).content("not-json"));
            if(result.andReturn().getResponse().getStatus()==429){limited=true; break;}
        }
        org.assertj.core.api.Assertions.assertThat(limited).isTrue();
    }
}
