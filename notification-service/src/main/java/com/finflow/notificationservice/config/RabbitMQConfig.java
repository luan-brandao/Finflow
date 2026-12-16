package com.finflow.notificationservice.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.amqp.core.*;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMQConfig {

    public static final String EXCHANGE_NAME = "finflow.finance.exchange";
    public static final String QUEUE_NAME = "finflow.notifications.queue";
    public static final String ROUTING_KEY_PATTERN = "finance.#";
    public static final String DLX_NAME = "finflow.dlx";
    public static final String DLQ_NAME = "finflow.notifications.dlq";

    @Bean
    public TopicExchange financeExchange() {
        return new TopicExchange(EXCHANGE_NAME, true, false);
    }

    @Bean
    public DirectExchange deadLetterExchange() {
        return new DirectExchange(DLX_NAME, true, false);
    }

    @Bean
    public Queue notificationsQueue() {
        return QueueBuilder.durable(QUEUE_NAME)
                .withArgument("x-dead-letter-exchange", DLX_NAME)
                .withArgument("x-dead-letter-routing-key", DLQ_NAME)
                .build();
    }

    @Bean
    public Queue notificationsDeadLetterQueue() {
        return QueueBuilder.durable(DLQ_NAME).build();
    }

    @Bean
    public Binding notificationsBinding(Queue notificationsQueue, TopicExchange financeExchange) {
        return BindingBuilder.bind(notificationsQueue).to(financeExchange).with(ROUTING_KEY_PATTERN);
    }

    @Bean
    public Binding deadLetterBinding(Queue notificationsDeadLetterQueue, DirectExchange deadLetterExchange) {
        return BindingBuilder.bind(notificationsDeadLetterQueue).to(deadLetterExchange).with(DLQ_NAME);
    }

    @Bean
    public MessageConverter jacksonMessageConverter(ObjectMapper objectMapper) {
        return new Jackson2JsonMessageConverter(objectMapper);
    }

    @Bean
    public RabbitTemplate rabbitTemplate(ConnectionFactory connectionFactory, MessageConverter jacksonMessageConverter) {
        RabbitTemplate rabbitTemplate = new RabbitTemplate(connectionFactory);
        rabbitTemplate.setMessageConverter(jacksonMessageConverter);
        return rabbitTemplate;
    }
}