package com.voltfit.api.repository;

import com.voltfit.api.domain.entity.AccountRequest;
import com.voltfit.api.domain.enums.RequestStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AccountRequestRepository extends JpaRepository<AccountRequest, UUID> {
    Optional<AccountRequest> findFirstByEmailIgnoreCaseOrderByRequestedAtDesc(String email);
    boolean existsByEmailIgnoreCaseAndStatus(String email, RequestStatus status);
    List<AccountRequest> findAllByOrderByRequestedAtDesc();
}
