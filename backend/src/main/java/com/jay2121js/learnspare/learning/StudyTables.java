package com.jay2121js.learnspare.learning;

import jakarta.persistence.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import com.jay2121js.learnspare.entity.*;

// Hibernate manages these tables with the same DDL configuration as the existing schema.
// All associations point to the original entities so course and video deletion can cascade.
@MappedSuperclass
abstract class OwnedRow {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    User account;
}

@Entity
@Table(name = "study_bookmarks", uniqueConstraints = @UniqueConstraint(columnNames = {"user_id","course_id"}))
class Bookmark extends OwnedRow {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "course_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    Course course;
}

@MappedSuperclass
abstract class VideoRow extends OwnedRow {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "video_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    Video video;
    @Column(name = "at_seconds", nullable = false)
    int atSeconds;
}

@Entity
@Table(name = "study_progress", uniqueConstraints = @UniqueConstraint(columnNames = {"user_id","video_id"}))
class LessonProgress extends VideoRow {
    @Column(nullable = false)
    boolean completed;
    @Column(name = "updated_ms", nullable = false)
    long updated;
}

@Entity
@Table(name = "study_notes", uniqueConstraints = @UniqueConstraint(columnNames = {"user_id","note_key"}))
class LessonNote extends VideoRow {
    @Column(name = "note_key", length = 64, nullable = false)
    String noteKey;
    @Column(name = "note_text", length = 2000, nullable = false)
    String noteText;
}

@Entity
@Table(name = "notifications", indexes = {
    @Index(name="inbox_history",columnList="user_id,id"),
    @Index(name="inbox_unread",columnList="user_id,seen,id")
})
class Notification extends OwnedRow {
    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="course_id",nullable=false)
    @OnDelete(action=OnDeleteAction.CASCADE)
    Course course;
    @Column(name="video_id") Long videoId;
    @Column(nullable=false,length=40) String kind;
    @Column(nullable=false,length=1200) String message;
    @Column(nullable=false) boolean seen;
    @Column(name="created_ms",nullable=false) long created;
}
