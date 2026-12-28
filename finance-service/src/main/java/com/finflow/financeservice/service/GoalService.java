package com.finflow.financeservice.service;

import com.finflow.financeservice.dto.GoalRequestDTO;
import com.finflow.financeservice.dto.GoalResponseDTO;
import com.finflow.financeservice.exception.AccessDeniedException;
import com.finflow.financeservice.exception.ResourceNotFoundException;
import com.finflow.financeservice.mapper.GoalMapper;
import com.finflow.financeservice.model.Goal;
import com.finflow.financeservice.repository.GoalRepository;
import com.finflow.financeservice.repository.TransactionRepository;
import com.finflow.financeservice.repository.CategoryRepository;
import com.finflow.financeservice.model.Transaction;
import com.finflow.financeservice.security.AuthenticatedUserProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import com.finflow.financeservice.model.TransactionType;
import java.math.BigDecimal;
import java.time.LocalDate;

@Service
@RequiredArgsConstructor
public class GoalService {

    private final GoalRepository goalRepository;
    private final TransactionRepository transactionRepository;
    private final CategoryRepository categoryRepository;
    private final GoalMapper goalMapper;
    private final AuthenticatedUserProvider authenticatedUserProvider;

    @Transactional
    public GoalResponseDTO create(GoalRequestDTO request) {
        UUID userId = authenticatedUserProvider.getUserId();

        Goal goal = goalMapper.toEntity(request);
        goal.setUserId(userId);
        if (request.status() != null) {
            goal.setStatus(request.status());
        } else {
            goal.setStatus("ACTIVE");
        }

        Goal savedGoal = goalRepository.save(goal);
        return goalMapper.toDTO(savedGoal);
    }

    @Transactional(readOnly = true)
    public List<GoalResponseDTO> findAll(boolean includeArchived) {
        UUID userId = authenticatedUserProvider.getUserId();
        return goalRepository.findByUserId(userId)
                .stream()
                .filter(goal -> includeArchived || goal.getArchivedAt() == null)
                .map(goalMapper::toDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public GoalResponseDTO findById(UUID id) {
        UUID userId = authenticatedUserProvider.getUserId();
        Goal goal = goalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Meta não encontrada."));

        if (!goal.getUserId().equals(userId)) {
            throw new AccessDeniedException("Acesso negado a esta meta.");
        }

        return goalMapper.toDTO(goal);
    }

    @Transactional
    public GoalResponseDTO update(UUID id, GoalRequestDTO request) {
        UUID userId = authenticatedUserProvider.getUserId();
        Goal goal = goalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Meta não encontrada."));

        if (!goal.getUserId().equals(userId)) {
            throw new AccessDeniedException("Acesso negado a esta meta.");
        }

        goalMapper.updateEntity(request, goal);
        if (request.status() != null) {
            goal.setStatus(request.status());
        }
        Goal updatedGoal = goalRepository.save(goal);
        return goalMapper.toDTO(updatedGoal);
    }

    @Transactional
    public void delete(UUID id) {
        UUID userId = authenticatedUserProvider.getUserId();
        Goal goal = goalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Meta não encontrada."));

        if (!goal.getUserId().equals(userId)) {
            throw new AccessDeniedException("Acesso negado a esta meta.");
        }

        boolean hasHistory = transactionRepository.existsByGoalId(id)
                || (goal.getCurrentAmount() != null
                    && goal.getCurrentAmount().compareTo(BigDecimal.ZERO) > 0);
        if (hasHistory) {
            goal.setArchivedAt(java.time.LocalDateTime.now());
            goalRepository.save(goal);
        } else {
            goalRepository.delete(goal);
        }
    }

    @Transactional
    public GoalResponseDTO restore(UUID id) {
        UUID userId = authenticatedUserProvider.getUserId();
        Goal goal = goalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Meta não encontrada."));
        if (!goal.getUserId().equals(userId)) {
            throw new AccessDeniedException("Acesso negado a esta meta.");
        }
        goal.setArchivedAt(null);
        return goalMapper.toDTO(goalRepository.save(goal));
    }

}
