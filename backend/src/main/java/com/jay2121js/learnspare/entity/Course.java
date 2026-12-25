package com.jay2121js.learnspare.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;

@Entity
@Getter
@Setter
@Table(name = "courses", indexes = {
    @Index(name="course_popularity",columnList="enrolledUsers,courseId"),
    @Index(name="course_level",columnList="difficultyLevel,courseId"),
    @Index(name="course_category",columnList="category,difficultyLevel")
})
public class Course {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long courseId;
    @Column(nullable=false,length=16)
    private String publication="PUBLISHED";
    String courseName;
    @Column(nullable = false)
    private String category;
    private String title;
    private String description;
    private String thumbnailUrl;
    private String thumbnailPublicId;
    private int lessonCount;
    private Float duration;
    private int commentCount;
    private String difficultyLevel;
    private double price;
    // Updated on enrollment. The inverse students collection can be stale during a flush.
    private int enrolledUsers;
    private String teacherName;
    @ManyToMany(mappedBy = "courses", cascade = {CascadeType.PERSIST, CascadeType.MERGE})
    @JsonIgnore
    private List<Student> students = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "teacher_id", referencedColumnName = "teacherId")
    @JsonBackReference
    private Teacher instructor;

    @OneToMany(mappedBy = "course", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Video> videos;


    private Date createdAt;


    @PrePersist
    protected void onCreate() {
        this.createdAt = new Date();
        this.students = (this.students == null) ? new ArrayList<>() : this.students;
        this.videos = (this.videos == null) ? new ArrayList<>() : this.videos;
        this.enrolledUsers = students.size(); // Set count here too
        this.duration = Float.parseFloat("0");
        this.lessonCount = this.videos.size();
    }
}
