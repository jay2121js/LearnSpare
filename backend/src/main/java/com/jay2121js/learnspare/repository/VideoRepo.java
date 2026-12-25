package com.jay2121js.learnspare.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.jay2121js.learnspare.dto.VideoDTO;
import com.jay2121js.learnspare.entity.Video;

@Repository
public interface VideoRepo  extends JpaRepository<Video,Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    java.util.Optional<Video> findLockedById(Long id);

    Video findVideoByVideoPublicId(String videoPublicId);
    void deleteByCourseCourseId(Long courseId);

}
