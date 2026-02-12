package com.example.chatapp.controller;

import com.example.chatapp.dto.MessageResponse;
import com.example.chatapp.dto.SendMessageRequest;
import com.example.chatapp.service.MessageService;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

@Controller
public class ChatWebSocketController {

    private final MessageService messageService;
    private final SimpMessagingTemplate messagingTemplate;

    public ChatWebSocketController(MessageService messageService, SimpMessagingTemplate messagingTemplate) {
        this.messageService = messageService;
        this.messagingTemplate = messagingTemplate;
    }

    @MessageMapping("/groups/{groupId}/send")
    public void sendMessage(@DestinationVariable Long groupId, SendMessageRequest request) {
        MessageResponse response = messageService.createMessage(
                groupId,
                request.getSenderUsername(),
                request.getContent()
        );
        messagingTemplate.convertAndSend("/topic/groups/" + groupId, response);
    }
}
