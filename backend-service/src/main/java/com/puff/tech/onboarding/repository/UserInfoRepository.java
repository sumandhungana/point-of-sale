package com.puff.tech.onboarding.repository;

import io.micronaut.data.annotation.Query;
import io.micronaut.data.model.query.builder.sql.Dialect;
import io.micronaut.data.r2dbc.annotation.R2dbcRepository;
import io.micronaut.data.repository.reactive.ReactiveStreamsCrudRepository;
import reactor.core.publisher.Mono;

@R2dbcRepository(dialect = Dialect.POSTGRES)
public interface UserInfoRepository extends ReactiveStreamsCrudRepository<UserInfoEntity, Long> {
    Mono<UserInfoEntity> findByUserName(String userName);
    Mono<UserInfoEntity> findByUserId(String userId);
    Mono<UserInfoEntity> findByEmail(String email);
    @Query("UPDATE user_info SET permission = :permission WHERE role = :role")
    Mono<Long> updatePermissionByRole(String role, String permission);

    // Number of users assigned to a role (user_info.role stores the role id as text)
    @Query("SELECT COUNT(*) FROM user_info WHERE role = :role")
    Mono<Long> countByRole(String role);
}
