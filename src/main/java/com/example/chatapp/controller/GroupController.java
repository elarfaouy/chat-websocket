package com.example.chatapp.controller;

import com.example.chatapp.dto.AddMemberRequest;
import com.example.chatapp.dto.CreateGroupRequest;
import com.example.chatapp.dto.GroupResponse;
import com.example.chatapp.dto.MemberResponse;
import com.example.chatapp.dto.MessageResponse;
import com.example.chatapp.service.GroupService;
import com.example.chatapp.service.MessageService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/groups")
public class GroupController {

    private final GroupService groupService;
    private final MessageService messageService;

    public GroupController(GroupService groupService, MessageService messageService) {
        this.groupService = groupService;
        this.messageService = messageService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GroupResponse createGroup(@Valid @RequestBody CreateGroupRequest request) {
        return groupService.createGroup(request.getName(), request.getOwnerUserId());
    }

    @GetMapping
    public List<GroupResponse> listGroups() {
        return groupService.listGroups();
    }

    @GetMapping("/{id}")
    public GroupResponse getGroup(@PathVariable Long id) {
        return groupService.getGroup(id);
    }

    @PostMapping("/{groupId}/members")
    @ResponseStatus(HttpStatus.CREATED)
    public MemberResponse addMember(@PathVariable Long groupId, @Valid @RequestBody AddMemberRequest request) {
        return groupService.addMember(groupId, request);
    }

    @GetMapping("/{groupId}/members")
    public List<MemberResponse> listMembers(@PathVariable Long groupId) {
        return groupService.listMembers(groupId);
    }

    @DeleteMapping("/{groupId}/members/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@PathVariable Long groupId, @PathVariable Long userId) {
        groupService.removeMember(groupId, userId);
    }

    @GetMapping("/{groupId}/messages")
    public List<MessageResponse> listMessages(
            @PathVariable Long groupId,
            @RequestParam Long userId,
            @RequestParam(defaultValue = "50") int limit
    ) {
        return messageService.listMessages(groupId, userId, limit);
    }
}
