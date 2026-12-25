package com.jay2121js.learnspare;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.transaction.annotation.EnableTransactionManagement;

@SpringBootApplication
@org.springframework.scheduling.annotation.EnableScheduling
@EnableTransactionManagement
public class LearnSpareApplication {

    public static void main(String[] args) {
        SpringApplication.run(LearnSpareApplication.class, args);
    }

}
