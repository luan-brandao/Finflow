package com.finflow.financeservice.service;

import com.finflow.financeservice.dto.CardRequestDTO;
import com.finflow.financeservice.dto.CardResponseDTO;
import com.finflow.financeservice.exception.ResourceNotFoundException;
import com.finflow.financeservice.mapper.CardMapper;
import com.finflow.financeservice.model.Card;
import com.finflow.financeservice.repository.CardRepository;
import com.finflow.financeservice.repository.TransactionRepository;
import com.finflow.financeservice.repository.CardInvoiceRepository;
import com.finflow.financeservice.security.AuthenticatedUserProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CardService {

    private final CardRepository cardRepository;
    private final TransactionRepository transactionRepository;
    private final CardInvoiceRepository cardInvoiceRepository;
    private final CardMapper cardMapper;
    private final AuthenticatedUserProvider authenticatedUserProvider;

    @Transactional
    public CardResponseDTO create(CardRequestDTO request) {
        UUID userId = authenticatedUserProvider.getUserId();

        if (request.creditLimit().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("O limite de crédito do cartão não pode ser negativo.");
        }

        Card card = new Card();
        card.setUserId(userId);
        card.setName(request.name().trim());
        card.setCreditLimit(request.creditLimit());
        card.setDueDay(request.dueDay());
        card.setPrepaidAmount(BigDecimal.ZERO);

        Card savedCard = cardRepository.save(card);

        return cardMapper.toResponseDTO(savedCard, BigDecimal.ZERO, savedCard.getCreditLimit());
    }

    @Transactional(readOnly = true)
    public List<CardResponseDTO> findAll(boolean includeArchived) {
        UUID userId = authenticatedUserProvider.getUserId();

        return cardRepository.findByUserId(userId)
                .stream()
                .filter(card -> includeArchived || card.getArchivedAt() == null)
                .map(this::mapToResponseDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public CardResponseDTO findById(UUID id) {
        UUID userId = authenticatedUserProvider.getUserId();

        Card card = cardRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cartão não encontrado."));

        return mapToResponseDTO(card);
    }

    @Transactional
    public CardResponseDTO update(UUID id, CardRequestDTO request) {
        UUID userId = authenticatedUserProvider.getUserId();

        Card card = cardRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cartão não encontrado."));

        if (request.creditLimit().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("O limite de crédito do cartão não pode ser negativo.");
        }

        BigDecimal used = transactionRepository.sumExpenseByCardId(id);
        if (request.creditLimit().compareTo(used) < 0) {
            throw new IllegalArgumentException("O limite do cartão não pode ser reduzido para um valor menor que o total já utilizado (R$ " + used + ").");
        }

        card.setName(request.name().trim());
        card.setCreditLimit(request.creditLimit());
        card.setDueDay(request.dueDay());

        Card updatedCard = cardRepository.save(card);

        return mapToResponseDTO(updatedCard);
    }

    @Transactional
    public void delete(UUID id) {
        UUID userId = authenticatedUserProvider.getUserId();

        Card card = cardRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cartão não encontrado."));

        boolean hasHistory = transactionRepository.existsByCardId(id)
                || cardInvoiceRepository.existsByCardId(id);
        if (!hasHistory) {
            cardRepository.delete(card);
            return;
        }

        BigDecimal unpaid = transactionRepository.sumExpenseByCardId(id)
                .subtract(cardInvoiceRepository.sumPaidInvoicesByCardId(id));
        if (unpaid.compareTo(BigDecimal.ZERO) > 0
                || cardInvoiceRepository.existsByCardIdAndStatus(id, "CLOSED")) {
            throw new IllegalArgumentException(
                    "Este cartão tem fatura em aberto. Feche e pague a fatura antes de arquivar.");
        }

        card.setArchivedAt(java.time.LocalDateTime.now());
        cardRepository.save(card);
    }

    @Transactional
    public CardResponseDTO restore(UUID id) {
        UUID userId = authenticatedUserProvider.getUserId();
        Card card = cardRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cartão não encontrado."));
        card.setArchivedAt(null);
        return mapToResponseDTO(cardRepository.save(card));
    }

    @Transactional
    public CardResponseDTO payAdvance(UUID cardId, BigDecimal amount) {
        UUID userId = authenticatedUserProvider.getUserId();
        Card card = cardRepository.findByIdAndUserId(cardId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Cartão não encontrado."));

        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("O valor do pagamento antecipado deve ser maior que zero.");
        }

        BigDecimal currentPrepaid = card.getPrepaidAmount() != null ? card.getPrepaidAmount() : BigDecimal.ZERO;
        card.setPrepaidAmount(currentPrepaid.add(amount));
        Card savedCard = cardRepository.save(card);
        return mapToResponseDTO(savedCard);
    }

    private CardResponseDTO mapToResponseDTO(Card card) {
        BigDecimal totalExpenses = transactionRepository.sumExpenseByCardId(card.getId());
        BigDecimal paidInvoicesSum = cardInvoiceRepository.sumPaidInvoicesByCardId(card.getId());
        BigDecimal prepaid = card.getPrepaidAmount() != null ? card.getPrepaidAmount() : BigDecimal.ZERO;
        BigDecimal used = totalExpenses.subtract(paidInvoicesSum).subtract(prepaid);
        if (used.compareTo(BigDecimal.ZERO) < 0) {
            used = BigDecimal.ZERO;
        }
        BigDecimal available = card.getCreditLimit().subtract(used);
        return cardMapper.toResponseDTO(card, used, available);
    }
}
