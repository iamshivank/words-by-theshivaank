package com.theshivaank.words.account;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface OwnerAccountRepository extends JpaRepository<OwnerAccount, UUID> {

    Optional<OwnerAccount> findBySingletonTrue();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from OwnerAccount a where a.singleton = true")
    OwnerAccount lockOwner();
}
