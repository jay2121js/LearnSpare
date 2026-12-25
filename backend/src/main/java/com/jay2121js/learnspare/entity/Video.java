package com.jay2121js.learnspare.entity;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "videos",indexes=@Index(name="video_delivery_due",columnList="retryAt"))
public class Video {

    @PrePersist
    public void init(){
        uploadDate = LocalDateTime.now();
        views = 0;
        likes = 0;
        if (hslReady == null) hslReady = false;
        if (embedVideo == null) embedVideo = false;
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String title;
    private String description;
    private Float duration; // in seconds
    private LocalDateTime uploadDate;

    @JsonIgnore private String videoUrl;  // Direct MP4 URL
    @JsonIgnore private String hlsUrl;    // HLS streaming URL
    private double fileSize; // in MB
    @JsonIgnore private String videoPublicId;
    private Boolean hslReady;
    // Null state denotes a legacy lesson, whose HLS URL was already exposed to students.
    private String deliveryState;
    private Long retryAt;
    private Integer checks;

    @JsonIgnore private String pendingPublicId;
    @JsonIgnore @Column(length=1024) private String pendingHls;
    @JsonIgnore @Column(length=1024) private String pendingUrl;
    @JsonIgnore private Float pendingDuration;

    public boolean playable() {
        return deliveryState==null ? hlsUrl!=null && !hlsUrl.isBlank() : Boolean.TRUE.equals(hslReady);
    }
    @ManyToOne// ← LAZY loading here
    @JoinColumn(name = "course_id", nullable = false)
    @JsonIgnore
    private Course course;

    private Boolean embedVideo;
    @JsonIgnore private String notesPublicId;
    @JsonIgnore private String notesUrl;
    private int views;
    private int likes;

}
