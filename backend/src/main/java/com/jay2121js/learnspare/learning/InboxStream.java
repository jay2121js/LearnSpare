package com.jay2121js.learnspare.learning;

import jakarta.annotation.PreDestroy;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import java.io.IOException;
import java.util.Set;
import java.util.concurrent.*;

@Component
class InboxStream {
    private final ConcurrentHashMap<Long,Set<SseEmitter>> tabs=new ConcurrentHashMap<>();
    private final Set<Long> pending=ConcurrentHashMap.newKeySet();
    // Only lightweight hints are asynchronous. The inbox itself is durable before any signal.
    private final ExecutorService delivery=Executors.newFixedThreadPool(2);

    SseEmitter connect(long uid) {
        var tab=new SseEmitter(300_000L);
        tabs.compute(uid,(id,group)->{
            if (group==null) group=ConcurrentHashMap.newKeySet();
            group.add(tab);
            return group;
        });
        tab.onCompletion(() -> remove(uid,tab));
        tab.onError(e -> remove(uid,tab));
        tab.onTimeout(() -> { remove(uid,tab); tab.complete(); });
        emit(uid,tab,"connected");
        return tab;
    }

    private void remove(long uid,SseEmitter tab) {
        tabs.computeIfPresent(uid,(id,group)->{
            group.remove(tab);
            return group.isEmpty()?null:group;
        });
    }

    @TransactionalEventListener
    public void changed(Notifications.Changed change) {
        for (long uid:change.users()) {
            if (tabs.containsKey(uid) && pending.add(uid)) {
                delivery.execute(()->{
                    pending.remove(uid);
                    var group=tabs.get(uid);
                    if (group!=null) group.forEach(tab->emit(uid,tab,"changed"));
                });
            }
        }
    }

    @Scheduled(fixedDelay=20000)
    void heartbeat() {
        tabs.forEach((uid,group)->group.forEach(tab->emit(uid,tab,"ping")));
    }

    private void emit(long uid,SseEmitter tab,String name) {
        try {
            tab.send(SseEmitter.event().name(name).data("1").reconnectTime(5000));
        } catch (IOException | IllegalStateException ex) {
            remove(uid,tab);
        }
    }

    @PreDestroy void shutdown() { delivery.shutdownNow(); }
}
