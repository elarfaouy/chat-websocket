package com.example.chatapp.dto;

import java.time.Instant;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class MessageResponse {

    private final Long id;
    private final Long groupId;
    private final Long senderId;
    private final String senderUsername;
    private final String content;
    private final Instant sentAt;
}
