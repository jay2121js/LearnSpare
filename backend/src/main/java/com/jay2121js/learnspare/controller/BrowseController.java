package com.jay2121js.learnspare.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.jay2121js.learnspare.service.AccountPrincipal;

import java.security.Principal;
import java.util.*;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

/** Bounded card queries. The existing catalog and filtering contracts remain available. */
@RestController
@RequestMapping("/Public")
@RequiredArgsConstructor
@Transactional(readOnly=true)
public class BrowseController {
    private final NamedParameterJdbcTemplate db;
    private static final String SELECT="""
        select c.courseId,c.title,c.thumbnailUrl,c.difficultyLevel,c.price,c.lessonCount,c.duration,c.category,c.teacherName,
               (select avg(r.stars) from course_reviews r where r.course_id=c.courseId) as rating,
               (select count(*) from course_reviews r where r.course_id=c.courseId) as ratingCount
        from courses c
        """;
    public record Card(long courseId,String title,String thumbnailUrl,String difficultyLevel,double price,
                       int lessonCount,Float duration,String category,String teacherName,double rating,long ratingCount) {}
    private static final RowMapper<Card> CARD=(r,i)->new Card(r.getLong(1),r.getString(2),r.getString(3),
            r.getString(4),r.getDouble(5),r.getInt(6),r.getObject(7,Float.class),r.getString(8),r.getString(9),
            r.getDouble("rating"),r.getLong("ratingCount"));
    public record Home(List<Card> courses,List<Card> learning,List<Card> teaching) {}
    public record Results(List<Card> content,long totalPages) {}

    @GetMapping("/discover")
    public Home discover(Principal principal,@RequestParam(defaultValue="") String level) {
        var params=new HashMap<String,Object>();
        String where=" where c.publication='PUBLISHED'";
        if (!level.isBlank() && !level.equals("All levels")) {
            where+=" and c.difficultyLevel=:level";
            params.put("level",level);
        }
        List<Card> learning=List.of(), teaching=List.of();
        if (principal!=null) {
            var user=AccountPrincipal.of(principal);
            params.put("uid",user.id);
            where+="""
                 and not exists (select 1 from student_courses sc join students s on sc.student_id=s.id
                        where sc.course_id=c.courseId and s.user_id=:uid)
                 and not exists (select 1 from teachers t where t.teacherId=c.teacher_id and t.user_id=:uid)
                """;
            learning=db.query(SELECT+"""
                join student_courses sc on sc.course_id=c.courseId join students s on s.id=sc.student_id
                where s.user_id=:uid order by
                (select max(p.updated_ms) from study_progress p join videos v on v.id=p.video_id
                    where p.user_id=:uid and v.course_id=c.courseId) desc,c.courseId limit 4
                """,params,CARD);
            if (user.role.name().equals("TEACHER"))
                teaching=db.query(SELECT+" join teachers t on t.teacherId=c.teacher_id where t.user_id=:uid order by c.courseId limit 4",params,CARD);
        }
        return new Home(db.query(SELECT+where+" order by c.courseId limit 8",params,CARD),learning,teaching);
    }

    @GetMapping("/cards")
    public List<Card> cards(@RequestParam List<Long> ids) {
        if (ids.size()>100) throw new ResponseStatusException(BAD_REQUEST);
        return ids.isEmpty()?List.of():db.query(SELECT+" where c.publication='PUBLISHED' and c.courseId in (:ids)",Map.of("ids",ids),CARD);
    }

    @GetMapping("/browse")
    public Results browse(@RequestParam(defaultValue="") String category,@RequestParam(defaultValue="") String difficulty,
            @RequestParam(defaultValue="") String search,@RequestParam(defaultValue="") String length,
            @RequestParam(defaultValue="") String cost,@RequestParam(defaultValue="") String sort,
            @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="false") boolean suggest) {
        var args=new HashMap<String,Object>();
        String where=" where c.publication='PUBLISHED'";
        if (!category.isBlank()) { where+=" and c.category=:category"; args.put("category",category); }
        if (!difficulty.isBlank()) { where+=" and c.difficultyLevel=:level"; args.put("level",difficulty); }
        if (!search.isBlank()) {
            where+="""
                 and (lower(c.title) like :text escape '!' or lower(c.courseName) like :text escape '!'
                    or lower(c.category) like :text escape '!' or lower(c.teacherName) like :text escape '!'
                    or lower(c.description) like :text escape '!')
                """;
            args.put("text","%"+search.trim().toLowerCase(Locale.ROOT).replace("!","!!").replace("%","!%").replace("_","!_")+"%");
        }
        where+=switch(cost) {case "Free" -> " and c.price=0"; case "Paid" -> " and c.price>0"; default -> "";};
        where+=switch(length) {
            case "Under 1 hour" -> " and c.duration>0 and c.duration<3600";
            case "1–3 hours" -> " and c.duration between 3600 and 10800";
            case "Over 3 hours" -> " and c.duration>10800";
            default -> "";
        };
        String order=switch(sort) {
            case "Newest" -> "c.createdAt desc";
            case "Shortest" -> "case when c.duration>0 then 0 else 1 end,c.duration";
            case "Title A–Z" -> "c.title";
            default -> "c.enrolledUsers desc";
        };
        if (suggest) return new Results(db.query(SELECT+where+" order by c.courseId limit 6",args,CARD),0);
        long offset=12L*Math.max(0,page);
        args.put("offset",offset);
        var cards=db.query(SELECT+where+" order by "+order+",c.courseId limit 12 offset :offset",args,CARD);
        long total=cards.size()<12 && (offset==0 || !cards.isEmpty())?offset+cards.size():
                db.queryForObject("select count(*) from courses c"+where,args,Long.class);
        return new Results(cards,(total+11)/12);
    }
}
