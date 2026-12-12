package com.puff.tech.onboarding.service;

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
 * Ensures existing user_info tables include the own_khatabook_only flag column
 * used to scope users created during KhataBook onboarding to a single KhataBook.
 */
@Singleton
public class UserSchemaInitializer implements ApplicationEventListener<StartupEvent> {

    private static final Logger LOG = LoggerFactory.getLogger(UserSchemaInitializer.class);

    private static final String ALTER_SQL =
            "ALTER TABLE IF EXISTS user_info " +
            "ADD COLUMN IF NOT EXISTS own_khatabook_only BOOLEAN DEFAULT FALSE";

    private final ConnectionFactory connectionFactory;

    public UserSchemaInitializer(ConnectionFactory connectionFactory) {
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
                err -> LOG.warn("Could not verify user_info schema columns: {}", err.getMessage()),
                () -> LOG.debug("Verified user_info schema columns")
        );
    }
}
