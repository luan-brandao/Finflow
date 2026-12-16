package com.finflow.userservice.config;

import com.finflow.userservice.model.Role;
import com.finflow.userservice.model.User;
import com.finflow.userservice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "finflow.demo.seed.enabled", havingValue = "true")
public class DemoUserSeeder implements ApplicationRunner {

    public static final UUID DEMO_USER_ID =
            UUID.fromString("00000000-0000-4000-8000-000000000001");
    public static final String DEMO_EMAIL = "demo@finflow.dev";
    private static final String DEMO_PASSWORD = "demo1234";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(ApplicationArguments args) {
        if (userRepository.existsByEmail(DEMO_EMAIL)) {
            return;
        }

        User demo = new User();
        demo.setId(DEMO_USER_ID);
        demo.setName("Usuário Demo");
        demo.setEmail(DEMO_EMAIL);
        demo.setPassword(passwordEncoder.encode(DEMO_PASSWORD));
        demo.setRole(Role.USER);
        demo.setOnboardingCompleted(true);

        userRepository.save(demo);
        log.info("Conta demo criada: {}", DEMO_EMAIL);
    }
}