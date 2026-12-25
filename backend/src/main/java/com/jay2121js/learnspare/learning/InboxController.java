package com.jay2121js.learnspare.learning;

import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import com.jay2121js.learnspare.service.AccountPrincipal;

import java.security.Principal;
import java.util.List;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/User/notifications/{account}")
@RequiredArgsConstructor
public class InboxController {
    private final JdbcTemplate db;
    private final ApplicationEventPublisher events;
    private final InboxStream stream;
    private static final int PAGE=20;

    public record Item(long id,String kind,String message,long courseId,Long videoId,boolean seen,long created) {}
    public record Inbox(List<Item> items,long unread,Long next) {}

    private void check(Principal p,long account) {
        if (AccountPrincipal.of(p).id!=account) throw new ResponseStatusException(FORBIDDEN);
    }

    public record Change(long id,String kind,long courseId) {}
    public record Summary(long unread,List<Change> changes) {}

    @GetMapping("/summary")
    @Transactional(readOnly=true)
    public Summary summary(Principal p,@PathVariable long account,@RequestParam(required=false) Long after,
                           HttpServletResponse response) {
        check(p,account);
        response.setHeader("Cache-Control","private, no-store");
        long count=db.queryForObject("select count(*) from notifications where user_id=? and seen=false",Long.class,account);
        var changes=db.query("""
            select id,kind,course_id from notifications
            where user_id=? and id>? order by id desc limit ?
            """,(r,i)->new Change(r.getLong(1),r.getString(2),r.getLong(3)),account,after==null?0:after,after==null?1:20);
        return new Summary(count,changes);
    }

    @GetMapping(produces="application/json")
    @Transactional(readOnly=true)
    public Inbox list(Principal p,@PathVariable long account,@RequestParam(defaultValue="false") boolean unread,
                      @RequestParam(required=false) Long before,HttpServletResponse response) {
        check(p,account);
        response.setHeader("Cache-Control","private, no-store");
        var items=db.query("""
            select n.id,n.kind,n.message,n.course_id,v.id,n.seen,n.created_ms from notifications n
            left join videos v on v.id=n.video_id and v.course_id=n.course_id
            where n.user_id=? and n.id<?
            """+(unread?" and n.seen=false":"")+" order by n.id desc limit ?",
            (r,i)->new Item(r.getLong(1),r.getString(2),r.getString(3),r.getLong(4),
                r.getObject(5,Long.class),r.getBoolean(6),r.getLong(7)),account,before==null?Long.MAX_VALUE:before,PAGE+1);
        long count=db.queryForObject("select count(*) from notifications where user_id=? and seen=false",Long.class,account);
        boolean more=items.size()>PAGE;
        return new Inbox(more?items.subList(0,PAGE):items,count,more?items.get(PAGE-1).id:null);
    }

    @GetMapping(value="/stream",produces="text/event-stream")
    public SseEmitter subscribe(Principal p,@PathVariable long account,HttpServletResponse response) {
        check(p,account);
        response.setHeader("Cache-Control","no-store, no-transform");
        response.setHeader("X-Accel-Buffering","no");
        return stream.connect(account);
    }

    @PutMapping({"/read","/{id}/read"})
    @Transactional
    @ResponseStatus(NO_CONTENT)
    public void read(Principal p,@PathVariable long account,@PathVariable(required=false) Long id) {
        check(p,account);
        int count=id==null?db.update("update notifications set seen=true where user_id=? and seen=false",account)
                :db.update("update notifications set seen=true where user_id=? and id=? and seen=false",account,id);
        if (count>0) events.publishEvent(new Notifications.Changed(account));
    }

    @DeleteMapping("/{id}")
    @Transactional
    @ResponseStatus(NO_CONTENT)
    public void delete(Principal p,@PathVariable long account,@PathVariable long id) {
        check(p,account);
        if (db.update("delete from notifications where user_id=? and id=?",account,id)>0)
            events.publishEvent(new Notifications.Changed(account));
    }
}
