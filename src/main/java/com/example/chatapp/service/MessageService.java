package com.example.chatapp.service;

import com.example.chatapp.dto.MessageResponse;
import com.example.chatapp.model.GroupChat;
import com.example.chatapp.model.Message;
import com.example.chatapp.model.User;
import com.example.chatapp.repository.MessageRepository;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MessageService {

    private final MessageRepository messageRepository;
    private final GroupService groupService;
    private final UserService userService;

    public MessageService(MessageRepository messageRepository, GroupService groupService, UserService userService) {
        this.messageRepository = messageRepository;
        this.groupService = groupService;
        this.userService = userService;
    }

    public MessageResponse createMessage(Long groupId, String senderUsername, String content) {
        String normalizedContent = content.trim();
        if (normalizedContent.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message content is empty");
        }
        GroupChat groupChat = groupService.findGroup(groupId);
        User sender = userService.findByUsername(senderUsername.trim());
        if (!groupService.isMember(groupId, sender.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "User is not a member of the group");
        }
        Message message = new Message();
        message.setGroupChat(groupChat);
        message.setSender(sender);
        message.setContent(normalizedContent);
        Message saved = messageRepository.save(message);
        return toResponse(saved);
    }

    public List<MessageResponse> listMessages(Long groupId, Long requesterUserId, int limit) {
        groupService.findGroup(groupId);
        if (!groupService.isMember(groupId, requesterUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "User is not a member of the group");
        }
        int safeLimit = Math.max(1, Math.min(limit, 200));
        List<Message> messages = messageRepository
                .findByGroupChatIdOrderBySentAtDesc(groupId, PageRequest.of(0, safeLimit));
        Collections.reverse(messages);
        return messages.stream().map(this::toResponse).collect(Collectors.toList());
    }

    private MessageResponse toResponse(Message message) {
        return new MessageResponse(
                message.getId(),
                message.getGroupChat().getId(),
                message.getSender().getId(),
                message.getSender().getUsername(),
                message.getContent(),
                message.getSentAt()
        );
    }
}
