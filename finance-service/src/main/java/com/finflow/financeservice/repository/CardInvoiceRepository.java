package com.finflow.financeservice.repository;

import com.finflow.financeservice.model.CardInvoice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.math.BigDecimal;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

@Repository
public interface CardInvoiceRepository extends JpaRepository<CardInvoice, UUID> {
    List<CardInvoice> findByCardId(UUID cardId);

    boolean existsByCardId(UUID cardId);

    boolean existsByCardIdAndStatus(UUID cardId, String status);
    Optional<CardInvoice> findByCardIdAndYearAndMonth(UUID cardId, int year, int month);
    List<CardInvoice> findByUserId(UUID userId);
    List<CardInvoice> findByUserIdAndStatus(UUID userId, String status);

    @Query("SELECT COALESCE(SUM(ci.amount), 0) FROM CardInvoice ci WHERE ci.cardId = :cardId AND ci.status = 'PAID'")
    BigDecimal sumPaidInvoicesByCardId(@Param("cardId") UUID cardId);
}
