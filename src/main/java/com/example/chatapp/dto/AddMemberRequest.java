package com.example.chatapp.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class AddMemberRequest {

    @NotNull
    private Long userId;

    @NotNull
    private Long requesterUserId;
}
