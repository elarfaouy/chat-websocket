package com.example.chatapp.repository;

import com.example.chatapp.model.GroupMembership;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GroupMembershipRepository extends JpaRepository<GroupMembership, Long> {
    List<GroupMembership> findByGroupChatId(Long groupChatId);
    Optional<GroupMembership> findByGroupChatIdAndUserId(Long groupChatId, Long userId);
    boolean existsByGroupChatIdAndUserId(Long groupChatId, Long userId);
}
