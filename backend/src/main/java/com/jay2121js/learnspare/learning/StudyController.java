package com.jay2121js.learnspare.learning;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.jay2121js.learnspare.repository.CourseRepo;
import com.jay2121js.learnspare.service.AccountPrincipal;

import java.security.Principal;
import java.util.List;
import java.util.ArrayList;
import java.util.Collections;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/User/study")
@RequiredArgsConstructor
public class StudyController {
    private final CourseRepo courses;
    private final JdbcTemplate db;
    private final Notifications notifications;

    public record Progress(long courseId, long videoId, int seconds, boolean completed, long updated, int total) {}
    public record Note(long courseId, long videoId, String id, int at, String text) {}
    public record Snapshot(long userId, List<Long> saved, List<Progress> progress, List<Note> notes) {}

    private long account(Principal principal) {
        return AccountPrincipal.of(principal).id;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Snapshot read(Principal principal) {
        long uid = account(principal);
        List<Long> saved=new ArrayList<>();
        List<Progress> progress=new ArrayList<>();
        List<Note> notes=new ArrayList<>();
        // One read of the account snapshot. Each branch uses the user_id prefix of its unique index.
        // Keep bookmark order newest first, progress chronological, and notes in creation order.
        db.query("""
            select 0 as row_kind,b.id as row_id,b.course_id,null as video_id,null as at_seconds,
                   null as finished,null as updated_ms,null as total,null as note_key,null as note_text
            from study_bookmarks b where b.user_id=?
            union all
            select 1,p.id,v.course_id,p.video_id,p.at_seconds,p.completed,p.updated_ms,
                   (select count(*) from videos x where x.course_id=v.course_id),null,null
            from study_progress p join videos v on v.id=p.video_id where p.user_id=?
            union all
            select 2,n.id,v.course_id,n.video_id,n.at_seconds,null,null,null,n.note_key,n.note_text
            from study_notes n join videos v on v.id=n.video_id where n.user_id=?
            order by row_kind,updated_ms,row_id
            """,rs -> {
                long course=rs.getLong("course_id");
                switch(rs.getInt("row_kind")) {
                    case 0 -> saved.add(course);
                    case 1 -> progress.add(new Progress(course,rs.getLong("video_id"),rs.getInt("at_seconds"),
                            rs.getBoolean("finished"),rs.getLong("updated_ms"),rs.getInt("total")));
                    case 2 -> notes.add(new Note(course,rs.getLong("video_id"),rs.getString("note_key"),
                            rs.getInt("at_seconds"),rs.getString("note_text")));
                }
            },uid,uid,uid);
        Collections.reverse(saved);
        return new Snapshot(uid,saved,progress,notes);
    }

    public enum Kind { SAVE, UNSAVE, POSITION, NOTE, REMOVE_NOTE }
    public record Change(@NotNull Kind kind, @Positive long courseId, Long videoId,
                         @Min(0) @Max(604800) int seconds, Boolean completed,
                         @Pattern(regexp="[A-Za-z0-9_-]{1,64}") String noteId,
                         @Size(max=2000) String text, boolean importing) {}

    // The principal determines ownership. The expected ID guards queued writes after account switches.
    @PutMapping("/{expected}")
    @ResponseStatus(NO_CONTENT)
    @Transactional
    public void change(Principal principal, @PathVariable long expected, @Valid @RequestBody Change c) {
        long uid = account(principal);
        if (uid != expected) throw new ResponseStatusException(CONFLICT);
        db.queryForObject("select id from users where id=? for update",Long.class,uid);
        if (c.kind == Kind.UNSAVE) {
            db.update("delete from study_bookmarks where user_id=? and course_id=?",uid,c.courseId);
            return;
        }
        if (c.kind == Kind.SAVE) {
            if (!courses.existsById(c.courseId)) throw new ResponseStatusException(NOT_FOUND);
            if (count("select count(*) from study_bookmarks where user_id=? and course_id=?",uid,c.courseId)==0)
                db.update("insert into study_bookmarks(user_id,course_id) values(?,?)",uid,c.courseId);
            return;
        }
        if (c.videoId==null) throw new ResponseStatusException(NOT_FOUND);
        // Validate the lesson and read both access paths and prior completion in one round trip.
        record Access(boolean enrolled,boolean owner,Boolean completed) {}
        var rows=db.query("""
            select case when sc.student_id is null then 0 else 1 end,
                   case when t.user_id=? then 1 else 0 end,p.completed
            from videos v join courses c on c.courseId=v.course_id
            left join teachers t on t.teacherId=c.teacher_id
            left join students s on s.user_id=?
            left join student_courses sc on sc.course_id=c.courseId and sc.student_id=s.id
            left join study_progress p on p.video_id=v.id and p.user_id=?
            where v.id=? and v.course_id=?
            """,(r,i)->new Access(r.getBoolean(1),r.getBoolean(2),
                r.getObject(3)==null?null:r.getBoolean(3)),uid,uid,uid,c.videoId,c.courseId);
        if(rows.isEmpty()) throw new ResponseStatusException(NOT_FOUND);
        var access=rows.get(0);
        if (c.kind == Kind.REMOVE_NOTE) {
            db.update("delete from study_notes where user_id=? and video_id=? and note_key=?",uid,c.videoId,c.noteId);
            return;
        }
        if (!access.enrolled && !access.owner)
            throw new ResponseStatusException(FORBIDDEN);
        if (c.kind == Kind.NOTE) {
            if (c.noteId == null || c.text == null || c.text.isBlank()) throw new ResponseStatusException(BAD_REQUEST);
            if (count("select count(*) from study_notes where user_id=? and note_key=?",uid,c.noteId)==0)
                db.update("insert into study_notes(user_id,video_id,note_key,at_seconds,note_text) values(?,?,?,?,?)",
                          uid,c.videoId,c.noteId,c.seconds,c.text);
            return;
        }
        boolean finishing=access.enrolled && Boolean.TRUE.equals(c.completed)
                && !c.importing && !Boolean.TRUE.equals(access.completed);
        long now = System.currentTimeMillis();
        if (access.completed==null) {
            db.update("insert into study_progress(user_id,video_id,at_seconds,completed,updated_ms) values(?,?,?,?,?)",
                      uid,c.videoId,c.seconds,Boolean.TRUE.equals(c.completed),now);
        } else if (!c.importing) {
            db.update("""
                update study_progress set at_seconds=?,completed=coalesce(?,completed),updated_ms=?
                where user_id=? and video_id=?
                """,c.seconds,c.completed,now,uid,c.videoId);
        }
        if (finishing && count("""
            select count(*) from videos v where v.course_id=? and not exists (
                select 1 from study_progress p where p.video_id=v.id and p.user_id=? and p.completed=true
            )
            """,c.courseId,uid)==0) notifications.completed(c.courseId,uid);
    }

    private int count(String query, Object... params) {
        return db.queryForObject(query,Integer.class,params);
    }
}
