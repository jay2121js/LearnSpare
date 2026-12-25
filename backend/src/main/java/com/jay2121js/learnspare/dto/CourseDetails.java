package com.jay2121js.learnspare.dto;

import java.time.LocalDateTime;
import java.util.Date;
import java.util.List;

import com.jay2121js.learnspare.entity.Course;
import com.jay2121js.learnspare.entity.Video;

/** Snapshot of the course page. No Hibernate collections or back references leave the transaction. */
public record CourseDetails(
        Long courseId, String courseName, String category, String title, String description,
        String thumbnailUrl, String thumbnailPublicId, int lessonCount, Float duration,
        int commentCount, String difficultyLevel, double price, int enrolledUsers,
        String teacherName, Date createdAt, String publication, List<Lesson> videos) {

    public static CourseDetails from(Course c, boolean member) {
        return new CourseDetails(
                c.getCourseId(), c.getCourseName(), c.getCategory(), c.getTitle(), c.getDescription(),
                c.getThumbnailUrl(), c.getThumbnailPublicId(), c.getLessonCount(), c.getDuration(),
                c.getCommentCount(), c.getDifficultyLevel(), c.getPrice(), c.getEnrolledUsers(),
                c.getTeacherName(), c.getCreatedAt(), c.getPublication(), c.getVideos().stream().map(v->Lesson.from(v,member)).toList());
    }

    public record Lesson(
            Long id, String title, String description, Float duration, LocalDateTime uploadDate,
            String videoUrl, String hlsUrl, double fileSize, String videoPublicId, Boolean hslReady, String deliveryState,
            Boolean embedVideo, String notesPublicId, String notesUrl, int views, int likes) {

        static Lesson from(Video v, boolean member) {
            String file=null, stream=null;
            if(member && v.playable()) {
                if(v.getHlsUrl()!=null && !v.getHlsUrl().isBlank()) stream=v.getHlsUrl();
                else file="/User/media/"+v.getId();
            }
            return new Lesson(
                    v.getId(), v.getTitle(), v.getDescription(), v.getDuration(), v.getUploadDate(),
                    file, stream, v.getFileSize(), null, v.playable(), v.getDeliveryState(),
                    v.getEmbedVideo(), null, member?v.getNotesUrl():null, v.getViews(), v.getLikes());
        }
    }
}
