package com.puff.tech.setting.service;

import io.micronaut.context.event.ApplicationEventListener;
import io.micronaut.context.event.StartupEvent;
import io.r2dbc.spi.ConnectionFactory;
import io.r2dbc.spi.Result;
import jakarta.inject.Singleton;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

/**
 * Ensures the integration_configs table exists when starting against an existing database.
 */
@Singleton
public class IntegrationConfigSchemaInitializer implements ApplicationEventListener<StartupEvent> {

    private static final Logger LOG = LoggerFactory.getLogger(IntegrationConfigSchemaInitializer.class);

    private static final String DDL =
            "CREATE TABLE IF NOT EXISTS integration_configs (" +
            "id BIGSERIAL PRIMARY KEY, " +
            "member_id BIGINT NOT NULL, " +
            "category VARCHAR(32) NOT NULL, " +
            "name VARCHAR(255) NOT NULL, " +
            "provider VARCHAR(128), " +
            "endpoint_url TEXT, " +
            "auth_type VARCHAR(64), " +
            "api_key TEXT, " +
            "api_secret TEXT, " +
            "token TEXT, " +
            "username VARCHAR(255), " +
            "password TEXT, " +
            "sender_id VARCHAR(255), " +
            "reply_to VARCHAR(255), " +
            "smtp_host VARCHAR(255), " +
            "smtp_port INTEGER, " +
            "use_tls BOOLEAN DEFAULT true, " +
            "http_method VARCHAR(16), " +
            "headers_json TEXT, " +
            "test_target VARCHAR(255), " +
            "sample_message TEXT, " +
            "is_active BOOLEAN DEFAULT true, " +
            "is_default BOOLEAN DEFAULT false, " +
            "notes TEXT, " +
            "created_by VARCHAR(255), " +
            "updated_by VARCHAR(255), " +
            "created_at TIMESTAMPTZ, " +
            "updated_at TIMESTAMPTZ" +
            ")";

    private final ConnectionFactory connectionFactory;

    public IntegrationConfigSchemaInitializer(ConnectionFactory connectionFactory) {
        this.connectionFactory = connectionFactory;
    }

    @Override
    public void onApplicationEvent(StartupEvent event) {
        Mono.usingWhen(
                Mono.from(connectionFactory.create()),
                conn -> Flux.from(conn.createStatement(DDL).execute())
                        .flatMap(Result::getRowsUpdated)
                        .then(),
                conn -> Mono.from(conn.close())
        ).subscribe(
                null,
                err -> LOG.warn("Could not initialize integration_configs table: {}", err.getMessage()),
                () -> LOG.debug("Verified integration_configs table")
        );
    }
}
