package com.hbdt.integration;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("dev")
@TestPropertySource(properties = {
        "ai.service.auto-start=false",
        "app.otp.dev-mode=true",
        "spring.jpa.show-sql=false",
        "spring.jpa.hibernate.ddl-auto=update"
})
@EnabledIfEnvironmentVariable(named = "MYSQL_IT_ENABLED", matches = "true")
class MySqlTransactionIntegrationTest {

    @Autowired
    private DataSource dataSource;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Test
    void connectsToRealMySql8Instance() throws Exception {
        try (Connection connection = dataSource.getConnection()) {
            DatabaseMetaData meta = connection.getMetaData();
            assertThat(meta.getDatabaseProductName()).containsIgnoringCase("MySQL");
            assertThat(meta.getDatabaseMajorVersion()).isGreaterThanOrEqualTo(8);
        }
    }

    @Test
    void coreOrderInventoryAndDebtTablesExistInMySqlSchema() {
        List<String> tables = jdbcTemplate.queryForList(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE()",
                String.class
        ).stream().map(String::toLowerCase).toList();

        assertThat(tables).contains(
                "sales_orders",
                "sales_order_items",
                "inventory_balances",
                "inventory_transactions",
                "customers",
                "debt_transactions",
                "products"
        );
    }

    @Test
    void transactionalRollbackPreventsPartialWrites() {
        jdbcTemplate.execute(
                "CREATE TABLE IF NOT EXISTS _hbdt_it_rollback_probe (id BIGINT PRIMARY KEY, note VARCHAR(64) NOT NULL)"
        );
        jdbcTemplate.update("DELETE FROM _hbdt_it_rollback_probe WHERE id = 1");

        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.executeWithoutResult(status -> {
            jdbcTemplate.update(
                    "INSERT INTO _hbdt_it_rollback_probe (id, note) VALUES (1, 'should-rollback')"
            );
            status.setRollbackOnly();
        });

        Integer remaining = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM _hbdt_it_rollback_probe WHERE id = 1",
                Integer.class
        );
        jdbcTemplate.execute("DROP TABLE IF EXISTS _hbdt_it_rollback_probe");

        assertThat(remaining).isZero();
    }
}
