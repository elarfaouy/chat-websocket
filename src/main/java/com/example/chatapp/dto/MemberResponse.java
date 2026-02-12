package com.example.chatapp.dto;

import java.time.Instant;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class MemberResponse {

    private final Long membershipId;
    private final Long userId;
    private final String username;
    private final Instant joinedAt;
}
