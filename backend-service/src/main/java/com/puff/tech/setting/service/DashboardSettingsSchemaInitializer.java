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
 * Ensures existing dashboard_settings tables include newer attached-section columns
 * when schema-generate is CREATE.
 */
@Singleton
public class DashboardSettingsSchemaInitializer implements ApplicationEventListener<StartupEvent> {

    private static final Logger LOG = LoggerFactory.getLogger(DashboardSettingsSchemaInitializer.class);

    private static final String ALTER_SQL =
            "ALTER TABLE IF EXISTS dashboard_settings " +
            "ADD COLUMN IF NOT EXISTS show_finance_summary BOOLEAN DEFAULT true";

    private final ConnectionFactory connectionFactory;

    public DashboardSettingsSchemaInitializer(ConnectionFactory connectionFactory) {
        this.connectionFactory = connectionFactory;
    }

    @Override
    public void onApplicationEvent(StartupEvent event) {
        Mono.usingWhen(
                Mono.from(connectionFactory.create()),
                conn -> Flux.from(conn.createStatement(ALTER_SQL).execute())
                        .flatMap(Result::getRowsUpdated)
                        .then(),
                conn -> Mono.from(conn.close())
        ).subscribe(
                null,
                err -> LOG.warn("Could not verify dashboard_settings schema columns: {}", err.getMessage()),
                () -> LOG.debug("Verified dashboard_settings schema columns")
        );
    }
}
