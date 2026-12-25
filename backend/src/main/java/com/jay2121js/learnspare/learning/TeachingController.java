package com.jay2121js.learnspare.learning;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.jay2121js.learnspare.repository.CourseRepo;
import com.jay2121js.learnspare.service.AccountPrincipal;

import java.security.Principal;
import java.util.List;

import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/Instructor/teaching")
@RequiredArgsConstructor
public class TeachingController {
    private final CourseRepo courses;
    private final JdbcTemplate db;
    private final Notifications notifications;

    public record Summary(long courseId, String title, int lessons, int enrolled, int started, int completed) {}
    public record Dashboard(long students, List<Summary> courses) {}
    public record Learner(long studentId, String name, String username, int completed, Long lastActivity) {}
    public record Enrollment(@NotBlank @Size(max=255) String username) {}

    private long instructor(Principal principal) {
        return AccountPrincipal.of(principal).id;
    }

    private void requireOwner(Principal principal, long courseId) {
        if (!courses.isCourseOwnedByUser(instructor(principal),courseId))
            throw new ResponseStatusException(FORBIDDEN);
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Dashboard dashboard(Principal principal) {
        long teacher = instructor(principal);
        Long students = db.queryForObject("""
            select count(distinct sc.student_id) from student_courses sc
            join courses c on c.courseId=sc.course_id join teachers t on t.teacherId=c.teacher_id
            where t.user_id=?
            """,Long.class,teacher);
        var summaries = db.query("""
            select c.courseId,c.title,coalesce(l.lessons,0),count(sc.student_id),count(a.user_id),
                   sum(case when l.lessons>0 and a.finished=l.lessons then 1 else 0 end)
            from courses c join teachers t on t.teacherId=c.teacher_id
            left join student_courses sc on sc.course_id=c.courseId
            left join students s on s.id=sc.student_id
            left join (
                select v.course_id,count(*) lessons from videos v
                join courses owned on owned.courseId=v.course_id
                join teachers ownerTeacher on ownerTeacher.teacherId=owned.teacher_id
                where ownerTeacher.user_id=? group by v.course_id
            ) l on l.course_id=c.courseId
            left join (
                select v.course_id,p.user_id,sum(case when p.completed=true then 1 else 0 end) finished
                from study_progress p join videos v on v.id=p.video_id
                join courses owned on owned.courseId=v.course_id
                join teachers ownerTeacher on ownerTeacher.teacherId=owned.teacher_id
                where ownerTeacher.user_id=? group by v.course_id,p.user_id
            ) a on a.course_id=c.courseId and a.user_id=s.user_id
            where t.user_id=?
            group by c.courseId,c.title,l.lessons order by c.courseId desc
            """,(rs,i)->new Summary(rs.getLong(1),rs.getString(2),rs.getInt(3),rs.getInt(4),rs.getInt(5),rs.getInt(6)),teacher,teacher,teacher);
        return new Dashboard(students,summaries);
    }

    @GetMapping("/{courseId}/students")
    @Transactional(readOnly = true)
    public List<Learner> roster(Principal principal, @PathVariable long courseId) {
        requireOwner(principal,courseId);
        return db.query("""
            select s.id,u.name,u.username,coalesce(a.finished,0),a.activity
            from student_courses sc join students s on s.id=sc.student_id
            join users u on u.id=s.user_id
            left join (
                select p.user_id,sum(case when p.completed=true then 1 else 0 end) finished,
                       max(p.updated_ms) activity
                from study_progress p join videos v on v.id=p.video_id
                where v.course_id=? group by p.user_id
            ) a on a.user_id=s.user_id
            where sc.course_id=? order by u.username
            """,(rs,i)->new Learner(rs.getLong(1),rs.getString(2),rs.getString(3),
                rs.getInt(4),rs.getObject(5,Long.class)),courseId,courseId);
    }

    @PostMapping("/{courseId}/students")
    @Transactional
    @ResponseStatus(NO_CONTENT)
    public void add(Principal principal, @PathVariable long courseId, @Valid @RequestBody Enrollment input) {
        requireOwner(principal,courseId);
        if (!"PUBLISHED".equals(db.queryForObject("select publication from courses where courseId=?",String.class,courseId)))
            throw new ResponseStatusException(CONFLICT,"Publish this course first");
        var matches = db.queryForList("""
            select s.id from students s join users u on s.user_id=u.id where u.username=?
            """,Long.class,input.username.trim());
        if (matches.isEmpty()) throw new ResponseStatusException(NOT_FOUND);
        long studentId=matches.get(0);
        lockCourse(courseId);
        if (db.queryForObject("select count(*) from student_courses where course_id=? and student_id=?",
                Integer.class,courseId,studentId)>0) throw new ResponseStatusException(CONFLICT);
        db.update("insert into student_courses(course_id,student_id) values(?,?)",courseId,studentId);
        refreshCount(courseId);
        long uid=db.queryForObject("select user_id from students where id=?",Long.class,studentId);
        notifications.enrolled(courseId,uid,true);
    }

    public record Announcement(@NotBlank @Size(max=500) String message) {}

    @PostMapping("/{courseId}/announcements")
    @Transactional
    public int announce(Principal principal, @PathVariable long courseId, @Valid @RequestBody Announcement input) {
        requireOwner(principal,courseId);
        return notifications.announce(courseId,input.message.strip());
    }

    @DeleteMapping("/{courseId}/students/{studentId}")
    @Transactional
    @ResponseStatus(NO_CONTENT)
    public void remove(Principal principal, @PathVariable long courseId, @PathVariable long studentId) {
        requireOwner(principal,courseId);
        lockCourse(courseId);
        db.update("delete from student_courses where course_id=? and student_id=?",courseId,studentId);
        refreshCount(courseId);
    }

    private void lockCourse(long id) {
        db.queryForObject("select courseId from courses where courseId=? for update",Long.class,id);
    }

    private void refreshCount(long id) {
        db.update("update courses set enrolledUsers=(select count(*) from student_courses where course_id=?) where courseId=?",id,id);
    }
}
