package com.example.chatapp.dto;

import java.time.Instant;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class GroupResponse {

    private final Long id;
    private final String name;
    private final Instant createdAt;
    private final Long ownerId;
    private final String ownerUsername;
}
