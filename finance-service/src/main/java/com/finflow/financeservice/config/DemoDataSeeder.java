package com.finflow.financeservice.config;

import com.finflow.financeservice.model.Card;
import com.finflow.financeservice.model.Category;
import com.finflow.financeservice.model.Goal;
import com.finflow.financeservice.model.MonthlyIncome;
import com.finflow.financeservice.model.Transaction;
import com.finflow.financeservice.model.TransactionType;
import com.finflow.financeservice.repository.CardRepository;
import com.finflow.financeservice.repository.CategoryRepository;
import com.finflow.financeservice.repository.GoalRepository;
import com.finflow.financeservice.repository.MonthlyIncomeRepository;
import com.finflow.financeservice.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "finflow.demo.seed.enabled", havingValue = "true")
public class DemoDataSeeder implements ApplicationRunner {

    // Mesmo UUID fixo usado pelo DemoUserSeeder no user-service
    private static final UUID DEMO_USER_ID =
            UUID.fromString("00000000-0000-4000-8000-000000000001");

    private final CategoryRepository categoryRepository;
    private final TransactionRepository transactionRepository;
    private final MonthlyIncomeRepository monthlyIncomeRepository;
    private final CardRepository cardRepository;
    private final GoalRepository goalRepository;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!transactionRepository.findByUserId(DEMO_USER_ID).isEmpty()) {
            return;
        }

        LocalDate today = LocalDate.now();

        Category salario = category("Salário");
        Category alimentacao = category("Alimentação");
        Category moradia = category("Moradia");
        Category transporte = category("Transporte");
        Category lazer = category("Lazer");

        Card card = new Card();
        card.setUserId(DEMO_USER_ID);
        card.setName("Nubank");
        card.setCreditLimit(new BigDecimal("8000.00"));
        card.setDueDay(10);
        card = cardRepository.save(card);

        monthlyIncome(today, "7500.00");
        monthlyIncome(today.minusMonths(1), "7500.00");

        goal("Reserva de emergência", "15000.00", "6200.00", today.plusMonths(8));
        goal("Viagem de férias", "6000.00", "1850.00", today.plusMonths(5));

        // Mês atual
        transaction("Salário mensal", "7500.00", TransactionType.INCOME,
                salario, dayOfMonth(today, 1), null);
        transaction("Aluguel", "1800.00", TransactionType.EXPENSE,
                moradia, dayOfMonth(today, 5), null);
        transaction("Mercado", "642.35", TransactionType.EXPENSE,
                alimentacao, dayOfMonth(today, 3), card);
        transaction("Conta de luz", "187.90", TransactionType.EXPENSE,
                moradia, dayOfMonth(today, 8), null);
        transaction("Combustível", "250.00", TransactionType.EXPENSE,
                transporte, dayOfMonth(today, 6), card);
        transaction("Cinema", "84.00", TransactionType.EXPENSE,
                lazer, dayOfMonth(today, 7), card);
        transaction("Restaurante", "156.70", TransactionType.EXPENSE,
                alimentacao, dayOfMonth(today, 9), card);
        transaction("Internet", "119.90", TransactionType.EXPENSE,
                moradia, dayOfMonth(today, 10), null);

        // Mês anterior, para o gráfico de evolução ter comparação
        LocalDate lastMonth = today.minusMonths(1);
        transaction("Salário mensal", "7500.00", TransactionType.INCOME,
                salario, dayOfMonth(lastMonth, 1), null);
        transaction("Aluguel", "1800.00", TransactionType.EXPENSE,
                moradia, dayOfMonth(lastMonth, 5), null);
        transaction("Mercado", "598.20", TransactionType.EXPENSE,
                alimentacao, dayOfMonth(lastMonth, 4), card);
        transaction("Combustível", "230.00", TransactionType.EXPENSE,
                transporte, dayOfMonth(lastMonth, 12), card);

        log.info("Dados demo criados para o usuário {}", DEMO_USER_ID);
    }

    private Category category(String name) {
        Category category = new Category();
        category.setName(name);
        category.setUserId(DEMO_USER_ID);
        category.setDefault(false);
        return categoryRepository.save(category);
    }

    private void monthlyIncome(LocalDate reference, String amount) {
        MonthlyIncome income = new MonthlyIncome();
        income.setUserId(DEMO_USER_ID);
        income.setYear(reference.getYear());
        income.setMonth(reference.getMonthValue());
        income.setAmount(new BigDecimal(amount));
        monthlyIncomeRepository.save(income);
    }

    private void goal(String title, String target, String current, LocalDate targetDate) {
        Goal goal = new Goal();
        goal.setUserId(DEMO_USER_ID);
        goal.setTitle(title);
        goal.setTargetAmount(new BigDecimal(target));
        goal.setCurrentAmount(new BigDecimal(current));
        goal.setTargetDate(targetDate);
        goalRepository.save(goal);
    }

    private void transaction(String description, String amount, TransactionType type,
                             Category category, LocalDate date, Card card) {
        Transaction transaction = new Transaction();
        transaction.setUserId(DEMO_USER_ID);
        transaction.setDescription(description);
        transaction.setAmount(new BigDecimal(amount));
        transaction.setType(type);
        transaction.setCategoryId(category.getId());
        transaction.setCardId(card != null ? card.getId() : null);
        transaction.setDate(date);
        transactionRepository.save(transaction);
    }

    // Dia fixo do mês, sem passar de hoje (nem do fim do mês)
    private LocalDate dayOfMonth(LocalDate reference, int day) {
        int safeDay = Math.min(day, reference.lengthOfMonth());
        LocalDate date = reference.withDayOfMonth(safeDay);
        return date.isAfter(LocalDate.now()) ? LocalDate.now() : date;
    }
}