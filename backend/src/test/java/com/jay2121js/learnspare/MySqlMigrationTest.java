package com.jay2121js.learnspare;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers(disabledWithoutDocker=true)
class MySqlMigrationTest {
    @Container static MySQLContainer<?> mysql=new MySQLContainer<>("mysql:8.4");
    @Test void freshAndRepeatMigrations() {
        var db=Flyway.configure().dataSource(mysql.getJdbcUrl(),mysql.getUsername(),mysql.getPassword()).load();
        assertThat(db.migrate().migrationsExecuted).isEqualTo(2);
        db.validate();
        assertThat(db.migrate().migrationsExecuted).isZero();
    }
}
