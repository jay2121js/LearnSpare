package com.jay2121js.learnspare.learning;

import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
public class Notifications {
    private final JdbcTemplate db;
    private final ApplicationEventPublisher events;

    record Changed(List<Long> users) {
        Changed(long userId) { this(List.of(userId)); }
    }
    private record Info(String title, Long owner) {}

    private Info info(long course) {
        return db.queryForObject("""
            select coalesce(nullif(c.title,''),c.courseName,'Your course'),t.user_id
            from courses c left join teachers t on t.teacherId=c.teacher_id where c.courseId=?
            """, (r,i) -> new Info(r.getString(1),r.getObject(2,Long.class)),course);
    }

    private void send(List<Long> users, long course, Long video, String kind, String message) {
        if (users.isEmpty()) return;
        long now=System.currentTimeMillis();
        // Multi-row inserts also batch on MySQL connections without rewriteBatchedStatements.
        for (int start=0;start<users.size();start+=200) {
            var batch=users.subList(start,Math.min(start+200,users.size()));
            String values=String.join(",",java.util.Collections.nCopies(batch.size(),"(?,?,?,?,?,false,?)"));
            db.update("insert into notifications(user_id,course_id,video_id,kind,message,seen,created_ms) values "+values,ps->{
                int index=1;
                for (long user:batch) {
                    ps.setLong(index++,user);
                    ps.setLong(index++,course);
                    ps.setObject(index++,video);
                    ps.setString(index++,kind);
                    ps.setString(index++,message);
                    ps.setLong(index++,now);
                }
            });
        }
        events.publishEvent(new Changed(users));
    }

    private List<Long> learners(long course) {
        return db.queryForList("""
            select distinct s.user_id from students s join student_courses sc on sc.student_id=s.id
            where sc.course_id=? and s.user_id is not null
            """,Long.class,course);
    }

    public void enrolled(long course, long student, boolean byInstructor) {
        var c=info(course);
        String name=db.queryForObject("select username from users where id=?",String.class,student);
        if (c.owner!=null) send(List.of(c.owner),course,null,"ENROLLMENT","@"+name+" enrolled in "+c.title);
        if (byInstructor) send(List.of(student),course,null,"ADDED","Your instructor enrolled you in "+c.title);
    }

    public void completed(long course, long student) {
        var c=info(course);
        String name=db.queryForObject("select username from users where id=?",String.class,student);
        send(List.of(student),course,null,"COMPLETED","You completed "+c.title);
        if (c.owner!=null) send(List.of(c.owner),course,null,"STUDENT_COMPLETED","@"+name+" completed "+c.title);
    }

    public int announce(long course, String text) {
        var recipients=learners(course);
        send(recipients,course,null,"ANNOUNCEMENT",info(course).title+" · "+text);
        return recipients.size();
    }

    public void lesson(long course, long video, String title, boolean updated, boolean upload) {
        var c=info(course);
        String label=title+" · "+c.title;
        send(learners(course),course,video,updated?"LESSON_UPDATED":"LESSON_NEW",label);
        if (upload && c.owner!=null) send(List.of(c.owner),course,video,"VIDEO_READY",label);
    }

    public void failure(long course, String title, String reason) {
        var c=info(course);
        if (c.owner!=null) send(List.of(c.owner),course,null,"VIDEO_FAILED",title+" · "+c.title+". "+reason);
    }
}
