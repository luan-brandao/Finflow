
package com.finflow.financeservice.service;

import com.finflow.financeservice.dto.PageResponseDTO;
import com.finflow.financeservice.dto.TransactionRequestDTO;
import com.finflow.financeservice.dto.TransactionResponseDTO;
import com.finflow.financeservice.exception.AccessDeniedException;
import com.finflow.financeservice.exception.ResourceNotFoundException;
import com.finflow.financeservice.mapper.TransactionMapper;
import com.finflow.financeservice.model.Transaction;
import com.finflow.financeservice.repository.CategoryRepository;
import com.finflow.financeservice.repository.TransactionRepository;
import com.finflow.financeservice.repository.CardInvoiceRepository;
import com.finflow.financeservice.repository.CardRepository;
import com.finflow.financeservice.repository.GoalRepository;
import com.finflow.financeservice.security.AuthenticatedUserProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import com.finflow.financeservice.model.TransactionType;
import com.finflow.financeservice.repository.CategoryBudgetRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class TransactionService {

    private final TransactionRepository transactionRepository;
    private final TransactionMapper transactionMapper;
    private final CategoryRepository categoryRepository;
    private final CardRepository cardRepository;
    private final GoalRepository goalRepository;
    private final EventPublisherService eventPublisherService;
    private final CategoryBudgetRepository categoryBudgetRepository;
    private final CardInvoiceRepository cardInvoiceRepository;
    private final AuthenticatedUserProvider authenticatedUserProvider;

    @Transactional
    public TransactionResponseDTO create(TransactionRequestDTO request) {

        UUID userId = authenticatedUserProvider.getUserId();

        validateCategory(request.categoryId(), userId, false);
        validateCard(request.cardId(), request.type(), userId, false);
        validateGoal(request.goalId(), userId, false);
        validateGoalWithdrawal(request.goalId(), request.type(), request.amount(), null, userId);
        validateCardLimit(request.cardId(), request.type(), request.amount(), null, userId);
        validateInvoiceOpen(request.cardId(), request.date());

        Transaction transaction = new Transaction();

        transaction.setUserId(userId);
        transaction.setDescription(request.description());
        transaction.setAmount(request.amount());
        transaction.setType(request.type());
        transaction.setCategoryId(request.categoryId());
        transaction.setCardId(request.cardId());
        transaction.setGoalId(request.goalId());
        transaction.setDate(request.date());

        Transaction savedTransaction =
                transactionRepository.save(transaction);

        updateGoalAmountOnCreate(request.goalId(), request.amount(), request.type());

        if (request.type() == TransactionType.EXPENSE) {
            checkCategoryBudgetLimits(userId, request.categoryId(), request.date());
        }

        return transactionMapper.toResponseDTO(savedTransaction);
    }

    @Transactional(readOnly = true)
    public PageResponseDTO<TransactionResponseDTO> findAll(Pageable pageable) {

        UUID userId = authenticatedUserProvider.getUserId();

        return PageResponseDTO.from(
                transactionRepository
                        .findByUserId(userId, pageable)
                        .map(transactionMapper::toResponseDTO)
        );
    }

    @Transactional(readOnly = true)
    public TransactionResponseDTO findById(UUID id) {

        UUID userId = authenticatedUserProvider.getUserId();

        Transaction transaction = findUserTransaction(id, userId);

        return transactionMapper.toResponseDTO(transaction);
    }

    @Transactional
    public TransactionResponseDTO update(
            UUID id,
            TransactionRequestDTO request
    ) {

        UUID userId = authenticatedUserProvider.getUserId();

        Transaction transaction = findUserTransaction(id, userId);

        validateInvoiceOpen(transaction.getCardId(), transaction.getDate());
        validateCategory(request.categoryId(), userId,
                request.categoryId().equals(transaction.getCategoryId()));
        validateCard(request.cardId(), request.type(), userId,
                request.cardId() != null && request.cardId().equals(transaction.getCardId()));
        validateGoal(request.goalId(), userId,
                request.goalId() != null && request.goalId().equals(transaction.getGoalId()));
        validateGoalWithdrawal(request.goalId(), request.type(), request.amount(), id, userId);
        validateCardLimit(request.cardId(), request.type(), request.amount(), id, userId);
        validateInvoiceOpen(request.cardId(), request.date());

        UUID oldGoalId = transaction.getGoalId();
        BigDecimal oldAmount = transaction.getAmount();
        TransactionType oldType = transaction.getType();

        transaction.setDescription(request.description());
        transaction.setAmount(request.amount());
        transaction.setType(request.type());
        transaction.setCategoryId(request.categoryId());
        transaction.setCardId(request.cardId());
        transaction.setGoalId(request.goalId());
        transaction.setDate(request.date());

        Transaction updatedTransaction =
                transactionRepository.save(transaction);

        updateGoalAmountOnDelete(oldGoalId, oldAmount, oldType);
        updateGoalAmountOnCreate(request.goalId(), request.amount(), request.type());

        if (request.type() == TransactionType.EXPENSE) {
            checkCategoryBudgetLimits(userId, request.categoryId(), request.date());
        }

        return transactionMapper.toResponseDTO(updatedTransaction);
    }

    @Transactional
    public void delete(UUID id) {

        UUID userId = authenticatedUserProvider.getUserId();

        Transaction transaction = findUserTransaction(id, userId);

        validateInvoiceOpen(transaction.getCardId(), transaction.getDate());

        UUID goalId = transaction.getGoalId();
        BigDecimal amount = transaction.getAmount();
        TransactionType type = transaction.getType();

        transactionRepository.delete(transaction);

        updateGoalAmountOnDelete(goalId, amount, type);
    }

    private void validateCategory(
            UUID categoryId,
            UUID userId,
            boolean allowArchived
    ) {

        var category = categoryRepository
                .findById(categoryId)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Categoria não encontrada."
                        )
                );

        if (!allowArchived && category.getArchivedAt() != null) {
            throw new IllegalArgumentException(
                    "Esta categoria está arquivada. Restaure ela para usar em novos lançamentos.");
        }

        if (category.isDefault()) {
            return;
        }

        if (!category.getUserId().equals(userId)) {
            throw new AccessDeniedException(
                    "Você não tem acesso a esta categoria."
            );
        }
    }

    private void validateCard(
            UUID cardId,
            TransactionType type,
            UUID userId,
            boolean allowArchived
    ) {
        if (cardId == null) {
            return;
        }

        if (type == TransactionType.INCOME) {
            throw new IllegalArgumentException(
                    "Receitas não podem ser associadas a um cartão de crédito."
            );
        }

        var card = cardRepository
                .findById(cardId)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Cartão não encontrado."
                        )
                );

        if (!card.getUserId().equals(userId)) {
            throw new AccessDeniedException(
                    "Você não tem acesso a este cartão de crédito."
            );
        }

        if (!allowArchived && card.getArchivedAt() != null) {
            throw new IllegalArgumentException(
                    "Este cartão está arquivado. Restaure ele para usar em novos lançamentos.");
        }
    }

    private void validateInvoiceOpen(UUID cardId, java.time.LocalDate date) {
        if (cardId == null || date == null) {
            return;
        }
        cardInvoiceRepository.findByCardIdAndYearAndMonth(cardId, date.getYear(), date.getMonthValue())
                .ifPresent(invoice -> {
                    throw new IllegalArgumentException(
                            "A fatura deste período já foi fechada. Lançamentos dela não podem ser criados, editados ou apagados.");
                });
    }

    private void validateCardLimit(
            UUID cardId,
            TransactionType type,
            BigDecimal amount,
            UUID excludeTransactionId,
            UUID userId
    ) {
        if (cardId == null || type != TransactionType.EXPENSE) {
            return;
        }

        var card = cardRepository
                .findById(cardId)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Cartão não encontrado."
                        )
                );

        BigDecimal used = transactionRepository.sumExpenseByCardId(cardId);

        if (excludeTransactionId != null) {
            var oldTx = transactionRepository.findByIdAndUserId(excludeTransactionId, userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Transação não encontrada."));
            if (oldTx.getCardId() != null && oldTx.getCardId().equals(cardId) && oldTx.getType() == TransactionType.EXPENSE) {
                used = used.subtract(oldTx.getAmount());
            }
        }

        BigDecimal newTotal = used.add(amount);
        if (newTotal.compareTo(card.getCreditLimit()) > 0) {
            BigDecimal available = card.getCreditLimit().subtract(used);
            throw new IllegalArgumentException(
                    "Esta despesa ultrapassa o limite disponível do cartão. Limite disponível: R$ " + available
            );
        }
    }

    private Transaction findUserTransaction(
            UUID id,
            UUID userId
    ) {

        return transactionRepository
                .findByIdAndUserId(id, userId)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Transação não encontrada."
                        )
                );
    }

    private void validateGoal(UUID goalId, UUID userId, boolean allowArchived) {
        if (goalId == null) {
            return;
        }
        var goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new ResourceNotFoundException("Meta não encontrada."));
        if (!goal.getUserId().equals(userId)) {
            throw new AccessDeniedException("Você não tem acesso a esta meta.");
        }
        if (!allowArchived && goal.getArchivedAt() != null) {
            throw new IllegalArgumentException(
                    "Esta meta está arquivada. Restaure ela para usar em novos lançamentos.");
        }
    }

    private void validateGoalWithdrawal(UUID goalId, TransactionType type, BigDecimal amount, UUID excludeTransactionId, UUID userId) {
        if (goalId == null || type != TransactionType.EXPENSE) {
            return;
        }
        var goal = goalRepository.findById(goalId)
                .orElseThrow(() -> new ResourceNotFoundException("Meta não encontrada."));
        if (!goal.getUserId().equals(userId)) {
            throw new AccessDeniedException("Você não tem acesso a esta meta.");
        }

        BigDecimal currentAmount = goal.getCurrentAmount() != null ? goal.getCurrentAmount() : BigDecimal.ZERO;
        
        if (excludeTransactionId != null) {
            var oldTx = transactionRepository.findByIdAndUserId(excludeTransactionId, userId).orElse(null);
            if (oldTx != null && goalId.equals(oldTx.getGoalId())) {
                if (oldTx.getType() == TransactionType.INCOME) {
                    currentAmount = currentAmount.subtract(oldTx.getAmount());
                } else {
                    currentAmount = currentAmount.add(oldTx.getAmount());
                }
            }
        }

        if (currentAmount.compareTo(amount) < 0) {
            throw new IllegalArgumentException(
                "Não é possível retirar este valor. Saldo disponível na meta \"" + goal.getTitle() + "\": R$ " + currentAmount
            );
        }
    }

    private void updateGoalAmountOnCreate(UUID goalId, BigDecimal amount, TransactionType type) {
        if (goalId == null) return;
        var goal = goalRepository.findById(goalId).orElse(null);
        if (goal != null) {
            if (type == TransactionType.INCOME) {
                goal.setCurrentAmount(goal.getCurrentAmount().add(amount));
            } else {
                goal.setCurrentAmount(goal.getCurrentAmount().subtract(amount));
            }

            if (goal.getCurrentAmount().compareTo(goal.getTargetAmount()) >= 0 && !goal.isReachedNotified()) {
                boolean early = !LocalDate.now().isAfter(goal.getTargetDate());
                String eventType = early ? "GOAL_REACHED_EARLY" : "GOAL_REACHED";
                String routingKey = early ? "finance.goal.reached.early" : "finance.goal.reached";

                Map<String, Object> payload = new HashMap<>();
                payload.put("goalId", goal.getId());
                payload.put("goalTitle", goal.getTitle());
                payload.put("currentAmount", goal.getCurrentAmount());
                payload.put("targetAmount", goal.getTargetAmount());
                payload.put("targetDate", goal.getTargetDate().toString());

                eventPublisherService.publishEvent(routingKey, eventType, goal.getUserId(), payload);
                goal.setReachedNotified(true);
            } else if (goal.getCurrentAmount().compareTo(goal.getTargetAmount()) < 0) {
                goal.setReachedNotified(false);
            }

            goalRepository.save(goal);
        }
    }

    private void updateGoalAmountOnDelete(UUID goalId, BigDecimal amount, TransactionType type) {
        if (goalId == null) return;
        var goal = goalRepository.findById(goalId).orElse(null);
        if (goal != null) {
            if (type == TransactionType.INCOME) {
                goal.setCurrentAmount(goal.getCurrentAmount().subtract(amount));
            } else {
                goal.setCurrentAmount(goal.getCurrentAmount().add(amount));
            }
            if (goal.getCurrentAmount().compareTo(goal.getTargetAmount()) < 0) {
                goal.setReachedNotified(false);
            }
            goalRepository.save(goal);
        }
    }

    private void checkCategoryBudgetLimits(UUID userId, UUID categoryId, LocalDate date) {
        if (categoryId == null) return;
        var budgetOpt = categoryBudgetRepository.findByCategoryId(categoryId);
        if (budgetOpt.isEmpty()) return;
        var budget = budgetOpt.get();

        LocalDate startOfMonth = date.withDayOfMonth(1);
        LocalDate endOfMonth = date.withDayOfMonth(date.lengthOfMonth());

        List<Transaction> txs = transactionRepository.findByUserIdAndPeriod(userId, startOfMonth, endOfMonth);
        BigDecimal total = txs.stream()
                .filter(t -> categoryId.equals(t.getCategoryId()))
                .filter(t -> t.getType() == TransactionType.EXPENSE)
                .map(Transaction::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal limit = budget.getLimitAmount();
        if (limit.compareTo(BigDecimal.ZERO) <= 0) return;

        BigDecimal ratio = total.divide(limit, 4, RoundingMode.HALF_UP);
        
        var category = categoryRepository.findById(categoryId).orElse(null);
        String categoryName = category != null ? category.getName() : "Categoria";

        Map<String, Object> payload = new HashMap<>();
        payload.put("categoryId", categoryId);
        payload.put("categoryName", categoryName);
        payload.put("budgetLimit", limit);
        payload.put("currentUsage", total);

        if (total.compareTo(limit) > 0 && !budget.isNotifiedOver()) {
            payload.put("percentage", ratio.multiply(BigDecimal.valueOf(100)).intValue());
            eventPublisherService.publishEvent("finance.budget.threshold", "BUDGET_EXCEEDED", userId, payload);
            budget.setNotifiedOver(true);
            categoryBudgetRepository.save(budget);
        } else if (total.compareTo(limit) == 0 && !budget.isNotified100()) {
            payload.put("percentage", 100);
            eventPublisherService.publishEvent("finance.budget.threshold", "BUDGET_PERCENT_100", userId, payload);
            budget.setNotified100(true);
            categoryBudgetRepository.save(budget);
        } else if (ratio.compareTo(BigDecimal.valueOf(0.80)) >= 0 && total.compareTo(limit) < 0 && !budget.isNotified80()) {
            payload.put("percentage", ratio.multiply(BigDecimal.valueOf(100)).intValue());
            eventPublisherService.publishEvent("finance.budget.threshold", "BUDGET_PERCENT_80", userId, payload);
            budget.setNotified80(true);
            categoryBudgetRepository.save(budget);
        }
    }
}

