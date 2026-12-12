package com.puff.tech.recyclebin.service;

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
 * Ensures existing recycle_bin tables created by schema-generate: CREATE have TEXT
 * columns and nullable optional fields instead of VARCHAR(255) NOT NULL defaults.
 */
@Singleton
public class RecycleBinSchemaInitializer implements ApplicationEventListener<StartupEvent> {

    private static final Logger LOG = LoggerFactory.getLogger(RecycleBinSchemaInitializer.class);

    private static final String ALTER_SQL =
            "ALTER TABLE IF EXISTS recycle_bin " +
            "ALTER COLUMN snapshot TYPE TEXT, " +
            "ALTER COLUMN subtitle TYPE TEXT, " +
            "ALTER COLUMN address TYPE TEXT, " +
            "ALTER COLUMN subtitle DROP NOT NULL, " +
            "ALTER COLUMN branch DROP NOT NULL, " +
            "ALTER COLUMN contact_number DROP NOT NULL, " +
            "ALTER COLUMN address DROP NOT NULL, " +
            "ALTER COLUMN snapshot DROP NOT NULL, " +
            "ALTER COLUMN deleted_by DROP NOT NULL, " +
            "ALTER COLUMN restored_by DROP NOT NULL, " +
            "ALTER COLUMN restored_at DROP NOT NULL";

    private final ConnectionFactory connectionFactory;

    public RecycleBinSchemaInitializer(ConnectionFactory connectionFactory) {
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
                err -> LOG.warn("Could not verify recycle_bin schema constraints: {}", err.getMessage()),
                () -> LOG.debug("Verified recycle_bin TEXT and nullable columns")
        );
    }
}
