package com.jay2121js.learnspare.service;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import com.jay2121js.learnspare.entity.Course;
import com.jay2121js.learnspare.entity.Video;
import com.jay2121js.learnspare.repository.VideoRepo;

import jakarta.transaction.Transactional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
public class VideoService {
    @Autowired
    private Cloudinary cloudinary;
    @Autowired
    private com.jay2121js.learnspare.learning.Notifications notifications;

    @Autowired
    private VideoRepo videoRepo;
    @Autowired
    private VideoAssets assets;
    @Autowired
    private org.springframework.context.ApplicationEventPublisher events;

    @Autowired
    private CourseService courseService;
    @Autowired
    private UtilServices utilServices;

    public Video getVideoById(Long id) {
        return videoRepo.findById(id).orElse(null);
    }
    @Transactional
    public boolean createVideo(MultipartFile videoFile, String title, String description, Long courseId) {
        Video video = new Video();
        video.setTitle(title);
        video.setDescription(description);
        Course course = courseService.getCourseById(courseId);
        video.setCourse(course);
        if (!uploadVideo(videoFile,video,false)) return false;
        videoRepo.save(video);
        course.setLessonCount(course.getLessonCount()+1);
        course.setDuration(video.getDuration()+course.getDuration());
        course.getVideos().add(video);
        return true;
    }

    public void saveVideo(Video video) {
        videoRepo.save(video);
    }

    @Transactional
    public boolean updateVideoDetails(String title,String description, Long videoId) {
        Video video = videoRepo.findLockedById(videoId).orElse(null);
        if (video != null) {
            String oldTitle=video.getTitle(), oldDescription=video.getDescription();
            video.setTitle((title == null || title.isEmpty()) ? video.getTitle() : title);
            video.setDescription((description == null || description.isEmpty()) ? video.getDescription() : description);
            if (video.playable() && video.getPendingPublicId()==null && (!java.util.Objects.equals(oldTitle,video.getTitle())
                    || !java.util.Objects.equals(oldDescription,video.getDescription()))) {
                notifications.lesson(video.getCourse().getCourseId(),videoId,video.getTitle(),true,false);
            }
            return true;
        }
        return false;
    }

    public List<Video> getAllVideo() {
                    return videoRepo.findAll();
            }

    @Transactional
    public boolean updateVideo(MultipartFile videoFile, Long videoId, String title, String description) {
        Video video = videoRepo.findLockedById(videoId).orElse(null);
        if (video == null) return false;
        String previous=video.getPendingPublicId(), previousUrl=video.getPendingUrl();
        if (!uploadVideo(videoFile,video,true)) return false;
        if (title!=null && !title.isBlank()) video.setTitle(title);
        if (description!=null) video.setDescription(description);
        if (previous!=null && !previous.equals(video.getPendingPublicId())) assets.removeAfterCommit(previous,previousUrl);
        return true;
    }

    public boolean deleteVideo(Long videoId) {
        try {
            Video video = videoRepo.findById(videoId).orElse(null);
            if (video == null) return false;
            cloudinary.uploader().destroy(video.getVideoPublicId(), ObjectUtils.asMap("resource_type","video","type",VideoAssets.type(video.getVideoUrl())));
            if (video.getPendingPublicId()!=null)
                cloudinary.uploader().destroy(video.getPendingPublicId(), ObjectUtils.asMap("resource_type","video","type",VideoAssets.type(video.getPendingUrl())));
            if (video.getNotesPublicId() != null) {
                cloudinary.uploader().destroy(video.getNotesPublicId(), ObjectUtils.asMap("resource_type", "raw"));
            }
            Course course = courseService.getByVideoId(videoId);
            course.setLessonCount(course.getLessonCount()-1);
            course.setDuration(course.getDuration()-video.getDuration());
            videoRepo.delete(video);
            courseService.save(course);

            return true;
        } catch (IOException e) {
            log.error("Video deletion failed.", e);
            return false;
        }
    }

    private boolean uploadVideo(MultipartFile file, Video video, boolean replacement) {
        if(file.isEmpty()) return false;
        Map<?,?> result;
        try {
            var staging = java.nio.file.Files.createTempFile("lesson-", ".video");
            try {
                file.transferTo(staging);
                var options = ObjectUtils.asMap("resource_type","video","type","authenticated","format","mp4");
                result = file.getSize() > 20L * 1024 * 1024
                        ? cloudinary.uploader().uploadLarge(staging.toFile(), options, 8 * 1024 * 1024)
                        : cloudinary.uploader().upload(staging.toFile(), options);
            } finally {
                java.nio.file.Files.deleteIfExists(staging);
            }
            String id=(String)result.get("public_id");
            String direct=(String)result.get("secure_url");
            String hls=null;
            if (id==null || id.isBlank() || ((hls==null || hls.isBlank()) &&
                    (direct==null || !direct.toLowerCase(java.util.Locale.ROOT).endsWith(".mp4"))))
                throw new IOException("Missing playback URL");
            float seconds=result.get("duration") instanceof Number d?d.floatValue():0f;
            if (hls!=null && hls.isBlank()) hls=null;
            if (replacement) {
                // Continue serving the current lesson until delivery can be confirmed.
                video.setHslReady(video.playable());
                video.setPendingPublicId(id);
                video.setPendingUrl(direct);
                video.setPendingHls(hls);
                video.setPendingDuration(seconds);
            } else {
                video.setVideoPublicId(id);
                video.setVideoUrl(direct);
                video.setHlsUrl(hls);
                video.setDuration(seconds);
                video.setHslReady(false);
            }
            video.setDeliveryState(replacement?"REPLACING":"PROCESSING");
            video.setChecks(0);
            video.setRetryAt(System.currentTimeMillis());
            events.publishEvent(new VideoDelivery.UploadPending());
            return true;
        } catch (IOException | RuntimeException ex) {
            log.warn("Cloudinary upload failed for course {}",video.getCourse().getCourseId());
            notifications.failure(video.getCourse().getCourseId(),video.getTitle(),"Upload failed. Try again.");
            return false;
        }
    }

    public boolean uploadThumbnail(MultipartFile thumbnail, Course course) {
        if (thumbnail.isEmpty() || thumbnail.getSize() > 10L * 1024 * 1024) return false;
        try {
            Map upload = cloudinary.uploader().upload(
                    thumbnail.getBytes(), ObjectUtils.asMap(
                            "resource_type", "image"
                    )
            );
            course.setThumbnailUrl(upload.get("secure_url").toString());
            course.setThumbnailPublicId(upload.get("public_id").toString());
            courseService.save(course);
            return true;
        } catch (IOException e) {
            log.error("Thumbnail upload failed.", e);
            return false;
        }
    }
    public boolean updateThumbnail(MultipartFile thumbnail, Course course) {
        try {
            String publicId = course.getThumbnailPublicId();
            if (uploadThumbnail(thumbnail, course)) {
                if (publicId != null && !publicId.isEmpty()){
                    cloudinary.uploader().destroy(publicId, ObjectUtils.emptyMap());}
            } }catch (Exception e) {
            log.error("Thumbnail update failed.", e);
            return false;
        }
        return true;
    }

    public void uploadNotesVideo(MultipartFile notesVideo, Video video) throws IOException {
        Map upload = cloudinary.uploader().upload(notesVideo.getBytes(), ObjectUtils.asMap("resource_type", "raw", "format", "pdf",
                "access_mode", "public"));
        video.setNotesPublicId(upload.get("public_id").toString());
        video.setNotesUrl(upload.get("secure_url").toString());
        saveVideo(video);
    }
    public void deleteNotesVideo(Video video) throws IOException {
        if (video.getNotesPublicId() != null) {
            cloudinary.uploader().destroy(video.getNotesPublicId(), ObjectUtils.asMap("resource_type", "raw"));
            video.setNotesPublicId(null);
            video.setNotesUrl(null);
        }
    }
    public void updateNotesVideo(MultipartFile notesVideo, Video video) throws IOException {
        cloudinary.uploader().destroy(video.getNotesPublicId(), ObjectUtils.asMap("resource_type", "raw"));
        uploadNotesVideo(notesVideo, video);
    }


    public Video getVideoByPublicId(String PublicId) {
       return videoRepo.findVideoByVideoPublicId(PublicId);
    }

    public void Embedvideos(String url,String title, String description, Long courseId){
            if (utilServices.checkUrl(url)){
                Course course = courseService.getCourseById(courseId);
                if (course == null) {
                    log.warn("Course not found for courseId: {}", courseId);
                    return;
                }
                Video video = new Video();
                video.setTitle(title);
                video.setDescription(description);
                video.setVideoUrl(url);
                video.setEmbedVideo(true);
                video.setCourse(course);
                videoRepo.save(video);
            }
    }
}
