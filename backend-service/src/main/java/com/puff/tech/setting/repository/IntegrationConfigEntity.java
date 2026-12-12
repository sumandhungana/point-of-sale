package com.puff.tech.setting.repository;

import io.micronaut.core.annotation.Introspected;
import io.micronaut.core.annotation.Nullable;
import io.micronaut.data.annotation.DateCreated;
import io.micronaut.data.annotation.DateUpdated;
import io.micronaut.data.annotation.GeneratedValue;
import io.micronaut.data.annotation.Id;
import io.micronaut.data.annotation.MappedEntity;
import io.micronaut.data.annotation.MappedProperty;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

/**
 * Unified member-scoped integration configuration for:
 * - API (Third-party REST APIs, webhooks, tokens, keys, secrets, basic auth)
 * - SMS (SMS gateways: partnerName, sender/form, token, apiUrl, testSms)
 * - GMAIL (Gmail / SMTP notification sender credentials)
 */
@Getter
@Setter
@Serdeable
@Introspected
@MappedEntity(value = "integration_configs")
public class IntegrationConfigEntity {

    @Id
    @GeneratedValue(GeneratedValue.Type.IDENTITY)
    private Long id;

    private Long memberId;

    /** API | SMS | GMAIL */
    private String category;

    private String name;

    @Nullable
    private String provider;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String endpointUrl;

    @Nullable
    private String authType;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String apiKey;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String apiSecret;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String token;

    @Nullable
    private String username;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String password;

    /** SMS "Form / Sender ID" or Gmail "From Display Name" */
    @Nullable
    private String senderId;

    @Nullable
    private String replyTo;

    @Nullable
    private String smtpHost;

    @Nullable
    private Integer smtpPort;

    private Boolean useTls = true;

    @Nullable
    private String httpMethod;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String headersJson;

    @Nullable
    private String testTarget;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String sampleMessage;

    private Boolean isActive = true;

    private Boolean isDefault = false;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String notes;

    @Nullable
    private String createdBy;

    @Nullable
    private String updatedBy;

    @DateCreated
    private Instant createdAt;

    @DateUpdated
    private Instant updatedAt;
}
