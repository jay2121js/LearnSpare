package com.jay2121js.learnspare.service;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import com.jay2121js.learnspare.learning.Notifications;

@Service
@RequiredArgsConstructor
public class VideoDelivery {
    private final JdbcTemplate db;
    private final PlaybackProbe probe;
    private final com.cloudinary.Cloudinary cloud;
    private final VideoAssets assets;
    private final com.jay2121js.learnspare.repository.VideoRepo videos;
    private final Notifications notifications;
    private final TransactionTemplate tx;

    private final java.util.concurrent.atomic.AtomicLong nextScan=new java.util.concurrent.atomic.AtomicLong();

    public record UploadPending() {}

    @org.springframework.transaction.event.TransactionalEventListener
    public void wake(UploadPending event) { nextScan.set(0); }

    private record Job(long id,long course,String asset,String hls,String direct,int checks) {}

    // Both a signed callback and the timer use the same idempotent delivery path.
    public void expedite(String asset) {
        db.update("update videos set retryAt=? where coalesce(pendingPublicId,videoPublicId)=? and retryAt is not null",
                System.currentTimeMillis(),asset);
        nextScan.set(0);
    }

    @Scheduled(fixedDelayString="${app.video-check-ms:5000}",initialDelayString="${app.video-check-ms:5000}")
    public void tick() {
        if (System.currentTimeMillis()>=nextScan.get()) checkDue();
    }

    public void checkDue() {
        // Set before the query so concurrent commits can always wake the scanner.
        nextScan.set(System.currentTimeMillis()+60000);
        var next=db.queryForObject("select min(retryAt) from videos where retryAt is not null",Long.class);
        if (next==null) return;
        if (next>System.currentTimeMillis()) {
            nextScan.accumulateAndGet(next,Math::min);
            return;
        }
        nextScan.set(0);
        var jobs=db.query("""
            select id,course_id,coalesce(pendingPublicId,videoPublicId),
              case when pendingPublicId is null then hlsUrl else pendingHls end,
              case when pendingPublicId is null then videoUrl else pendingUrl end,checks
            from videos where retryAt<=? order by retryAt,id limit 6
            """,(r,i)->new Job(r.getLong(1),r.getLong(2),r.getString(3),r.getString(4),
                r.getString(5),r.getInt(6)),System.currentTimeMillis());
        for (var job:jobs) {
            // Keep the network call outside the transaction and guard against replacements and other workers.
            String url=job.hls!=null?job.hls:job.direct;
            if ("authenticated".equals(VideoAssets.type(url))) url=SecureMedia.source(cloud,job.asset);
            boolean ready=probe.available(url,job.hls!=null);
            tx.executeWithoutResult(status->finish(job,ready));
        }
    }

    private void finish(Job job,boolean ready) {
        var v=videos.findLockedById(job.id).orElse(null);
        if (v==null || v.getRetryAt()==null || v.getChecks()!=job.checks) return;
        boolean replacement=v.getPendingPublicId()!=null;
        if (!job.asset.equals(replacement?v.getPendingPublicId():v.getVideoPublicId())) return;
        int attempts=job.checks+1;
        v.setChecks(attempts);
        if (!ready) {
            v.setRetryAt(System.currentTimeMillis()+
                    (attempts<4?10000L:attempts<12?60000L:attempts<24?300000L:3600000L));
            if (attempts==12) {
                v.setDeliveryState(replacement?"REPLACEMENT_FAILED":"FAILED");
                notifications.failure(job.course,v.getTitle(),"Playback check failed. We’ll keep retrying.");
            }
            return;
        }
        if (replacement) {
            String old=v.getVideoPublicId(), oldUrl=v.getVideoUrl();
            float previous=v.getDuration()==null?0f:v.getDuration();
            db.update("update courses set duration=coalesce(duration,0)+? where courseId=?",
                    v.getPendingDuration()-previous,job.course);
            v.setVideoPublicId(job.asset);
            v.setHlsUrl(job.hls);
            v.setVideoUrl(job.direct);
            v.setDuration(v.getPendingDuration());
            v.setPendingPublicId(null);
            v.setPendingHls(null);
            v.setPendingUrl(null);
            v.setPendingDuration(null);
            if (old!=null && !old.equals(job.asset)) assets.removeAfterCommit(old,oldUrl);
        }
        v.setRetryAt(null);
        v.setHslReady(true);
        v.setDeliveryState("READY");
        notifications.lesson(job.course,job.id,v.getTitle(),replacement,true);
    }
}
