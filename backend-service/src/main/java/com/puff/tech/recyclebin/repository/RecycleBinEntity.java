package com.puff.tech.recyclebin.repository;

import com.puff.tech.onboarding.repository.MemberEntity;
import com.puff.tech.recyclebin.enums.RecycleBinEntityType;
import io.micronaut.core.annotation.Introspected;
import io.micronaut.core.annotation.Nullable;
import io.micronaut.data.annotation.GeneratedValue;
import io.micronaut.data.annotation.Id;
import io.micronaut.data.annotation.MappedEntity;
import io.micronaut.data.annotation.MappedProperty;
import io.micronaut.data.annotation.Relation;
import io.micronaut.data.annotation.TypeDef;
import io.micronaut.data.model.DataType;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Getter
@Setter
@Serdeable
@Introspected
@MappedEntity("recycle_bin")
public class RecycleBinEntity {

    @Id
    @GeneratedValue(GeneratedValue.Type.IDENTITY)
    private Long id;

    @Relation(Relation.Kind.MANY_TO_ONE)
    @MappedProperty("member_id")
    private MemberEntity member;

    @TypeDef(type = DataType.STRING)
    private RecycleBinEntityType entityType;

    private Long entityId;
    private String title;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String subtitle;

    @Nullable
    private String branch;

    @Nullable
    private String contactNumber;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String address;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String snapshot;

    private Boolean restored = false;

    @Nullable
    private String deletedBy;

    private Instant deletedAt;

    @Nullable
    private String restoredBy;

    @Nullable
    private Instant restoredAt;
}
