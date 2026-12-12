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

@Singleton
public class BillPrintSettingsSchemaInitializer implements ApplicationEventListener<StartupEvent> {

    private static final Logger LOG = LoggerFactory.getLogger(BillPrintSettingsSchemaInitializer.class);

    private static final String DDL =
            "CREATE TABLE IF NOT EXISTS bill_print_settings (" +
            "id BIGSERIAL PRIMARY KEY, " +
            "member_id BIGINT NOT NULL UNIQUE, " +
            "active_template VARCHAR(32) DEFAULT 'PREMIUM', " +
            "printer_type VARCHAR(32) DEFAULT 'REGULAR', " +
            "premium_bill VARCHAR(255), " +
            "thermal_bill VARCHAR(255), " +
            "basic_bill VARCHAR(255), " +
            "regular_printer_field1 VARCHAR(255), " +
            "regular_printer_field2 VARCHAR(255), " +
            "regular_printer_field3 VARCHAR(255), " +
            "thermal_printer_field1 VARCHAR(255), " +
            "thermal_printer_field2 VARCHAR(255), " +
            "thermal_printer_field3 VARCHAR(255), " +
            "show_company_name BOOLEAN DEFAULT true, " +
            "show_company_logo BOOLEAN DEFAULT true, " +
            "show_address BOOLEAN DEFAULT true, " +
            "show_email BOOLEAN DEFAULT true, " +
            "show_phone BOOLEAN DEFAULT true, " +
            "show_pan_vat BOOLEAN DEFAULT true, " +
            "company_name VARCHAR(255), " +
            "company_logo TEXT, " +
            "address VARCHAR(255), " +
            "email VARCHAR(255), " +
            "phone VARCHAR(100), " +
            "pan_vat VARCHAR(100), " +
            "show_authorized_signature BOOLEAN DEFAULT true, " +
            "authorized_signature_text VARCHAR(255), " +
            "change_signature VARCHAR(255), " +
            "show_terms_and_conditions BOOLEAN DEFAULT true, " +
            "terms_and_conditions TEXT, " +
            "footer_disclaimer VARCHAR(255), " +
            "paper_size VARCHAR(32) DEFAULT 'a4', " +
            "orientation VARCHAR(32) DEFAULT 'portrait', " +
            "company_text_size VARCHAR(32) DEFAULT 'medium', " +
            "invoice_text_size VARCHAR(32) DEFAULT 'medium', " +
            "show_tax_breakdown BOOLEAN DEFAULT true, " +
            "show_payment_mode BOOLEAN DEFAULT true, " +
            "show_customer_details BOOLEAN DEFAULT true, " +
            "updated_by VARCHAR(255), " +
            "created_at TIMESTAMPTZ, " +
            "updated_at TIMESTAMPTZ" +
            ")";

    private final ConnectionFactory connectionFactory;

    public BillPrintSettingsSchemaInitializer(ConnectionFactory connectionFactory) {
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
                err -> LOG.warn("Could not initialize bill_print_settings table: {}", err.getMessage()),
                () -> LOG.debug("Verified bill_print_settings table")
        );
    }
}
