package com.puff.tech.financemanagement.repository;

import io.micronaut.core.annotation.Introspected;
import io.micronaut.core.annotation.Nullable;
import io.micronaut.data.annotation.DateCreated;
import io.micronaut.data.annotation.DateUpdated;
import io.micronaut.data.annotation.GeneratedValue;
import io.micronaut.data.annotation.Id;
import io.micronaut.data.annotation.MappedProperty;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Columns shared by income_entries, expense_entries and cashbook_entries.
 * Every row is scoped to an organization through member_id.
 */
@Getter
@Setter
@Introspected
public abstract class FinanceEntryBase {

    @Id
    @GeneratedValue(GeneratedValue.Type.AUTO)
    private Long id;

    @MappedProperty("member_id")
    private Long memberId;

    /** Per-organization running number used to build entryNo (INC-0001 ...). */
    private Integer seqNo;

    private String entryNo;

    private LocalDate entryDate;

    @Nullable
    private Long categoryId;

    @Nullable
    private String categoryName;

    /** Who paid us / whom we paid (free text). */
    @Nullable
    private String partyName;

    private String paymentMode;

    @MappedProperty(definition = "NUMERIC(19,2) NOT NULL")
    private BigDecimal amount;

    /** IN or OUT. Fixed for income (IN) and expense (OUT). */
    private String direction;

    @Nullable
    private String remarks;

    @Nullable
    private String createdBy;

    @DateCreated
    private Instant createdAt;

    @Nullable
    private String updatedBy;

    @DateUpdated
    private Instant updatedAt;
}
