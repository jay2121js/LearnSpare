package com.jay2121js.learnspare.learning;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jay2121js.learnspare.repository.CourseRepo;
import com.jay2121js.learnspare.service.AccountPrincipal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;
import java.security.Principal;
import java.util.*;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequiredArgsConstructor
@Transactional(readOnly=true)
public class AcademyController {
    private final JdbcTemplate db;
    private final CourseRepo courses;
    private final ObjectMapper json;

    public record Question(@NotBlank @Size(max=400) String prompt,
           @NotNull @Size(min=2,max=5) List<@NotBlank @Size(max=180) String> options,
           @NotNull @Min(0) Integer correct) {}
    public record Exam(@Min(0) int revision,@Min(1) @Max(100) int passMark,
           @NotEmpty @Size(max=20) List<@NotNull @Valid Question> questions) {}
    public record Submission(int revision,@NotEmpty @Size(max=20) List<@NotNull Integer> answers) {}
    public record Result(int score,int correct,int total,boolean passed) {}
    public record Certificate(String code,String learner,String course,Integer score,long issued) {}
    public record Resource(long videoId,String label) {}
    public record Overview(int revision,int passMark,List<?> questions,Integer best,int completed,int total,
                           Certificate certificate,List<Resource> resources) {}

    private long uid(Principal p) {return AccountPrincipal.of(p).id;}
    private void owner(Principal p,long id) {
        if(!courses.isCourseOwnedByUser(uid(p),id)) throw new ResponseStatusException(FORBIDDEN);
    }
    private long learner(Principal p,long id) {
        long user=uid(p);
        if(!courses.isCourseEnrolledByUser(user,id) || courses.isCourseOwnedByUser(user,id))
            throw new ResponseStatusException(FORBIDDEN);
        return user;
    }
    private void lock(long id) {
        if(db.queryForList("select courseId from courses where courseId=? for update",Long.class,id).isEmpty())
            throw new ResponseStatusException(NOT_FOUND);
    }
    private Exam read(long id) {
        return db.query("select revision, pass_mark, questions from assessments where course_id=?", (r,i)->{
            try {
                return new Exam(r.getInt(1),r.getInt(2),json.readValue(r.getString(3),new TypeReference<List<Question>>(){}));
            } catch(JsonProcessingException ex) {throw new IllegalStateException("Invalid assessment data",ex);}
        },id).stream().findFirst().orElse(new Exam(0,70,List.of()));
    }
    private static Certificate certificate(java.sql.ResultSet r,int row) throws java.sql.SQLException {
        return new Certificate(r.getString(1),r.getString(2),r.getString(3),r.getObject(4,Integer.class),r.getLong(5));
    }
    private static final String CERT="select code,learner,course_title,score,issued_ms from certificates ";

    @GetMapping("/User/academy/{id}")
    public Overview overview(Principal p,@PathVariable long id) {
        long user=uid(p);
        boolean teacher=courses.isCourseOwnedByUser(user,id);
        if(!teacher) learner(p,id);
        Exam e=read(id);
        var totals=db.queryForObject("""
            select count(*),count(case when p.completed=true then 1 end)
            from videos v left join study_progress p on v.id=p.video_id and p.user_id=?
            where v.course_id=?
            """,(r,i)->new int[]{r.getInt(1),r.getInt(2)},user,id);
        var best=db.queryForObject("select max(score) from attempts where user_id=? and course_id=? and revision=?",
                Integer.class,user,id,e.revision);
        var cert=db.query(CERT+"where user_id=? and course_id=? and revision=?",AcademyController::certificate,
                user,id,e.revision).stream().findFirst().orElse(null);
        var files=db.query("""
            select f.video_id,f.label from lesson_files f join videos v on f.video_id=v.id where v.course_id=? order by v.id
            """,(r,i)->new Resource(r.getLong(1),r.getString(2)),id);
        List<?> items=teacher?e.questions:e.questions.stream().map(q->Map.of("prompt",q.prompt,"options",q.options)).toList();
        return new Overview(e.revision,e.passMark,items,best,totals[1],totals[0],cert,files);
    }

    @PutMapping("/Instructor/academy/{id}/exam")
    @Transactional
    public int publish(Principal p,@PathVariable long id,@Valid @RequestBody Exam input) throws JsonProcessingException {
        owner(p,id);
        lock(id);
        if(input.revision!=read(id).revision) throw new ResponseStatusException(CONFLICT,"The quiz has changed. Reload to edit.");
        for(Question q:input.questions) {
            if(q.correct>=q.options.size() || q.options.stream().map(v->v.trim().toLowerCase(Locale.ROOT)).distinct().count()!=q.options.size())
                throw new ResponseStatusException(BAD_REQUEST,"Check the answer and use distinct choices.");
        }
        String encoded=json.writeValueAsString(input.questions);
        if(encoded.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>60000)
            throw new ResponseStatusException(BAD_REQUEST,"Shorten the questions or answer options.");
        if(input.revision==0) db.update("insert into assessments(course_id,revision,pass_mark,questions,updated_ms) values(?,1,?,?,?)",
                id,input.passMark,encoded,System.currentTimeMillis());
        else db.update("update assessments set revision=revision+1,pass_mark=?,questions=?,updated_ms=? where course_id=?",
                input.passMark,encoded,System.currentTimeMillis(),id);
        return input.revision+1;
    }

    @PostMapping("/User/academy/{id}/attempts")
    @Transactional
    public Result submit(Principal p,@PathVariable long id,@Valid @RequestBody Submission submission) {
        long user=learner(p,id);
        Exam exam=read(id);
        if(exam.revision==0 || submission.revision!=exam.revision) throw new ResponseStatusException(CONFLICT,"Reload the current assessment.");
        int count=exam.questions.size(),correct=0;
        if(submission.answers.size()!=count) throw new ResponseStatusException(BAD_REQUEST);
        for(int i=0;i<count;i++){
            int answer=submission.answers.get(i);
            var q=exam.questions.get(i);
            if(answer<0 || answer>=q.options.size()) throw new ResponseStatusException(BAD_REQUEST);
            if(answer==q.correct) correct++;
        }
        int score=correct*100/count;
        boolean passed=score>=exam.passMark;
        db.update("insert into attempts(course_id,user_id,revision,score,passed,submitted_ms) values(?,?,?,?,?,?)",
                id,user,exam.revision,score,passed,System.currentTimeMillis());
        return new Result(score,correct,count,passed);
    }

    @PostMapping("/User/academy/{id}/certificate")
    @Transactional
    public Certificate issue(Principal p,@PathVariable long id) {
        lock(id);
        long user=learner(p,id);
        var state=overview(p,id);
        if(state.certificate!=null) return state.certificate;
        if(state.total==0 || state.completed!=state.total ||
                (state.revision>0 && (state.best==null || state.best<state.passMark)))
            throw new ResponseStatusException(CONFLICT,"Complete every lesson and pass any required assessment.");
        String code=UUID.randomUUID().toString();
        long now=System.currentTimeMillis();
        String name=AccountPrincipal.of(p).name;
        if(name==null || name.isBlank()) throw new ResponseStatusException(BAD_REQUEST,"Set your display name before claiming a certificate.");
        db.update("""
            insert into certificates(code,learner,course_title,user_id,course_id,revision,score,issued_ms)
            select ?,?,coalesce(title,courseName,'Course'),?,courseId,?,?,? from courses where courseId=?
            """,code,name,user,state.revision,state.best,now,id);
        return verify(code);
    }

    @GetMapping("/Public/certificates/{code}")
    public Certificate verify(@PathVariable String code) {
        return db.query(CERT+"where code=?",AcademyController::certificate,code).stream().findFirst()
                .orElseThrow(()->new ResponseStatusException(NOT_FOUND));
    }

    @PutMapping("/Instructor/academy/{id}/publication")
    @Transactional
    public void publication(Principal p,@PathVariable long id,@RequestParam String state) {
        owner(p,id);
        if(!Set.of("PUBLISHED","DRAFT","ARCHIVED").contains(state)) throw new ResponseStatusException(BAD_REQUEST);
        lock(id);
        if(state.equals("DRAFT") && db.queryForObject("select count(*) from student_courses where course_id=?",Integer.class,id)>0)
            throw new ResponseStatusException(CONFLICT,"Archive a course with active enrollments.");
        db.update("update courses set publication=? where courseId=?",state,id);
    }

    private void video(long id,long video) {
        if(db.queryForObject("select count(*) from videos where id=? and course_id=?",Integer.class,video,id)==0)
            throw new ResponseStatusException(NOT_FOUND);
    }

    @PutMapping("/Instructor/academy/{id}/files/{video}")
    @Transactional
    public void upload(Principal p,@PathVariable long id,@PathVariable long video,
                       @RequestParam String label,@RequestParam MultipartFile file) throws IOException {
        owner(p,id);
        video(id,video);
        if(label.isBlank() || label.length()>160 || file.getSize()>5242880)
            throw new ResponseStatusException(BAD_REQUEST,"Use a label and a PDF up to 5 MB.");
        byte[] data=file.getBytes();
        if(data.length<5 || !new String(data,0,5,java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-"))
            throw new ResponseStatusException(BAD_REQUEST,"Choose a PDF file.");
        db.update("delete from lesson_files where video_id=?",video);
        db.update("insert into lesson_files(video_id,label,content) values(?,?,?)",video,label.strip(),data);
    }

    @DeleteMapping("/Instructor/academy/{id}/files/{video}")
    @Transactional
    public void remove(Principal p,@PathVariable long id,@PathVariable long video) {
        owner(p,id);
        video(id,video);
        db.update("delete from lesson_files where video_id=?",video);
    }

    @GetMapping("/User/academy/{id}/files/{video}")
    public ResponseEntity<byte[]> download(Principal p,@PathVariable long id,@PathVariable long video) {
        if(!courses.isCourseOwnedByUser(uid(p),id)) learner(p,id);
        video(id,video);
        byte[] data=db.query("select content from lesson_files where video_id=?",(r,i)->r.getBytes(1),video)
                .stream().findFirst().orElseThrow(()->new ResponseStatusException(NOT_FOUND));
        return ResponseEntity.ok().header("Content-Disposition","attachment; filename=lesson-"+video+".pdf")
                .header("Content-Type","application/pdf").header("Cache-Control","private, no-store").body(data);
    }

    public record Review(@Min(1) @Max(5) int stars,@NotBlank @Size(max=800) String feedback) {}
    @GetMapping("/User/academy/{id}/review")
    public ResponseEntity<Review> myReview(Principal p,@PathVariable long id) {
        long user=learner(p,id);
        return db.query("select stars,feedback from course_reviews where course_id=? and user_id=?",
                (r,i)->new Review(r.getInt(1),r.getString(2)),id,user).stream().findFirst()
                .map(ResponseEntity::ok).orElseGet(()->ResponseEntity.noContent().build());
    }

    @PutMapping("/User/academy/{id}/review")
    @Transactional
    public void review(Principal p,@PathVariable long id,@RequestBody @Valid Review input) {
        long user=learner(p,id);
        db.update("delete from course_reviews where user_id=? and course_id=?",user,id);
        db.update("insert into course_reviews(course_id,user_id,stars,feedback,updated_ms) values(?,?,?,?,?)",
                id,user,input.stars,input.feedback.strip(),System.currentTimeMillis());
    }

    @GetMapping("/Public/reviews/{id}")
    public Map<String,Object> reviews(@PathVariable long id) {
        if(db.queryForObject("select count(*) from courses where courseId=? and publication='PUBLISHED'",Integer.class,id)==0)
            throw new ResponseStatusException(NOT_FOUND);
        var entries=db.query("""
            select r.stars,r.feedback,coalesce(nullif(trim(u.name),''),'Learner'),r.updated_ms from course_reviews r join users u on u.id=r.user_id
            where r.course_id=? order by r.updated_ms desc,r.user_id limit 10
            """,(r,i)->Map.of("stars",r.getInt(1),"feedback",r.getString(2),"name",r.getString(3),"updatedMs",r.getLong(4)),id);
        // Each bucket covers all reviews, including those outside the latest ten.
        long[] distribution=new long[5];
        db.query("select stars,count(*) from course_reviews where course_id=? group by stars",
                row -> { distribution[row.getInt(1)-1]=row.getLong(2); },id);
        long total=0,points=0;
        for (int i=0;i<distribution.length;i++) {
            total+=distribution[i];
            points+=(i+1)*distribution[i];
        }
        return Map.of("total",total,"average",total==0?0d:(double)points/total,
                "distribution",distribution,"entries",entries);
    }
}
