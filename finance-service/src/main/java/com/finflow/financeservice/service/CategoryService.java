package com.finflow.financeservice.service;

import com.finflow.financeservice.dto.CategoryRequestDTO;
import com.finflow.financeservice.dto.CategoryResponseDTO;
import com.finflow.financeservice.exception.ResourceNotFoundException;
import com.finflow.financeservice.mapper.CategoryMapper;
import com.finflow.financeservice.model.Category;
import com.finflow.financeservice.repository.CategoryRepository;
import com.finflow.financeservice.repository.TransactionRepository;
import com.finflow.financeservice.security.AuthenticatedUserProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final CategoryMapper categoryMapper;
    private final TransactionRepository transactionRepository;
    private final AuthenticatedUserProvider authenticatedUserProvider;

    @Transactional
    public CategoryResponseDTO create(CategoryRequestDTO request) {

        UUID userId = authenticatedUserProvider.getUserId();

        var existing = categoryRepository.findByUserIdAndNameIgnoreCase(userId, request.name().trim());
        if (existing.isPresent()) {
            Category found = existing.get();
            if (found.getArchivedAt() != null) {
                found.setArchivedAt(null);
                return categoryMapper.toResponseDTO(categoryRepository.save(found));
            }
            throw new IllegalArgumentException(
                    "Você já possui uma categoria com esse nome."
            );
        }

        Category category = new Category();

        category.setName(request.name().trim());
        category.setUserId(userId);
        category.setDefault(false);

        Category savedCategory = categoryRepository.save(category);

        return categoryMapper.toResponseDTO(savedCategory);
    }

    @Transactional(readOnly = true)
    public List<CategoryResponseDTO> findAll(boolean includeArchived) {

        UUID userId = authenticatedUserProvider.getUserId();

        return categoryRepository
                .findByUserIdIsNullOrUserId(userId)
                .stream()
                .filter(category -> includeArchived || category.getArchivedAt() == null)
                .map(categoryMapper::toResponseDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public CategoryResponseDTO findById(UUID id) {

        UUID userId = authenticatedUserProvider.getUserId();

        Category category = categoryRepository
                .findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Categoria não encontrada."
                        )
                );

        validateAccess(category, userId);

        return categoryMapper.toResponseDTO(category);
    }

    @Transactional
    public CategoryResponseDTO update(
            UUID id,
            CategoryRequestDTO request
    ) {

        UUID userId = authenticatedUserProvider.getUserId();

        Category category = categoryRepository
                .findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Categoria não encontrada."
                        )
                );

        validateAccess(category, userId);

        if (categoryRepository.existsByNameAndUserId(
                request.name(),
                userId
        ) && !category.getName().equals(request.name())) {

            throw new IllegalArgumentException(
                    "Você já possui uma categoria com esse nome."
            );
        }

        category.setName(request.name());

        Category updatedCategory = categoryRepository.save(category);

        return categoryMapper.toResponseDTO(updatedCategory);
    }

    @Transactional
    public void delete(UUID id) {

        UUID userId = authenticatedUserProvider.getUserId();

        Category category = categoryRepository
                .findById(id)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Categoria não encontrada."
                        )
                );

        validateAccess(category, userId);

        if (transactionRepository.existsByCategoryId(id)) {
            category.setArchivedAt(java.time.LocalDateTime.now());
            categoryRepository.save(category);
        } else {
            categoryRepository.delete(category);
        }
    }

    @Transactional
    public CategoryResponseDTO restore(UUID id) {
        UUID userId = authenticatedUserProvider.getUserId();
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Categoria não encontrada."));
        validateAccess(category, userId);
        category.setArchivedAt(null);
        return categoryMapper.toResponseDTO(categoryRepository.save(category));
    }

    private void validateAccess(
            Category category,
            UUID userId
    ) {

        if (category.isDefault()) {
            throw new IllegalArgumentException(
                    "Categorias padrão não podem ser alteradas ou excluídas."
            );
        }

        if (!userId.equals(category.getUserId())) {
            throw new IllegalArgumentException(
                    "Você não possui permissão para acessar esta categoria."
            );
        }
    }
}