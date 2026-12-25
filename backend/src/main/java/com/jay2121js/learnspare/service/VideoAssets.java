package com.jay2121js.learnspare.service;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Slf4j
@Component
@RequiredArgsConstructor
class VideoAssets {
    private final Cloudinary cloudinary;

    static String type(String url) {
        return url!=null && url.contains("/video/authenticated/")?"authenticated":"upload";
    }

    void removeAfterCommit(String id,String url) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() {
                try {
                    cloudinary.uploader().destroy(id,ObjectUtils.asMap("resource_type","video","type",type(url)));
                } catch (Exception e) {
                    log.warn("Previous video asset may need manual cleanup: {}",id);
                }
            }
        });
    }
}
