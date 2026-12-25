package com.jay2121js.learnspare.learning;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.jay2121js.learnspare.repository.CourseRepo;
import com.jay2121js.learnspare.service.AccountPrincipal;

import java.security.Principal;
import java.util.List;
import static org.springframework.http.HttpStatus.FORBIDDEN;

@RestController
@RequiredArgsConstructor
public class InsightsController {
    private final CourseRepo courses;
    private final JdbcTemplate db;
    public record Lesson(long id,String title,int started,int completed) {}
    public record Assessment(int participants,int passed,int attempts,double average) {}
    public record Activity(int enrolled,int active,int inactive,int unstarted) {}
    public record Report(Activity activity,Assessment assessment,List<Lesson> lessons,int certificates) {}

    @Transactional(readOnly=true)
    @GetMapping("/Instructor/teaching/{id}/insights")
    public Report report(Principal p,@PathVariable long id) {
        if(!courses.isCourseOwnedByUser(AccountPrincipal.of(p).id,id)) throw new ResponseStatusException(FORBIDDEN);
        long since=System.currentTimeMillis()-7L*86400000;
        var activity=db.queryForObject("""
            select count(*),count(case when activity>=? then 1 end),count(case when activity<? then 1 end),
                count(*)-count(activity)
            from student_courses sc join students s on sc.student_id=s.id
            left join (
                select p.user_id,max(p.updated_ms) activity from study_progress p
                join videos v on p.video_id=v.id where v.course_id=? group by p.user_id
            ) a on a.user_id=s.user_id where sc.course_id=?
            """,(r,i)->new Activity(r.getInt(1),r.getInt(2),r.getInt(3),r.getInt(4)),since,since,id,id);
        var lessons=db.query("""
            select v.id,v.title,count(sc.student_id),count(case when sc.student_id is not null and p.completed=true then 1 end)
            from videos v left join study_progress p on p.video_id=v.id
            left join students s on s.user_id=p.user_id
            left join student_courses sc on sc.student_id=s.id and sc.course_id=v.course_id
            where v.course_id=? group by v.id,v.title order by v.id
            """,(r,i)->new Lesson(r.getLong(1),r.getString(2),r.getInt(3),r.getInt(4)),id);
        var assessment=db.queryForObject("""
            select count(distinct a.user_id),count(distinct case when a.passed=true then a.user_id end),
                   count(*),coalesce(avg(a.score),0)
            from attempts a join assessments q on q.course_id=a.course_id and q.revision=a.revision
            join students s on s.user_id=a.user_id join student_courses sc on sc.student_id=s.id and sc.course_id=a.course_id
            where a.course_id=?
            """,(r,i)->new Assessment(r.getInt(1),r.getInt(2),r.getInt(3),r.getDouble(4)),id);
        return new Report(activity,assessment,lessons,db.queryForObject(
                "select count(*) from certificates where course_id=?",Integer.class,id));
    }
}
