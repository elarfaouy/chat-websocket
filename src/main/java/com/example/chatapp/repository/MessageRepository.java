package com.example.chatapp.repository;

import com.example.chatapp.model.Message;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MessageRepository extends JpaRepository<Message, Long> {
    List<Message> findByGroupChatIdOrderBySentAtDesc(Long groupChatId, Pageable pageable);
}
