package com.example.chatapp.service;

import com.example.chatapp.dto.AddMemberRequest;
import com.example.chatapp.dto.GroupResponse;
import com.example.chatapp.dto.MemberResponse;
import com.example.chatapp.model.GroupChat;
import com.example.chatapp.model.GroupMembership;
import com.example.chatapp.model.User;
import com.example.chatapp.repository.GroupChatRepository;
import com.example.chatapp.repository.GroupMembershipRepository;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class GroupService {

    private final GroupChatRepository groupChatRepository;
    private final GroupMembershipRepository membershipRepository;
    private final UserService userService;

    public GroupService(
            GroupChatRepository groupChatRepository,
            GroupMembershipRepository membershipRepository,
            UserService userService
    ) {
        this.groupChatRepository = groupChatRepository;
        this.membershipRepository = membershipRepository;
        this.userService = userService;
    }

    @Transactional
    public GroupResponse createGroup(String name, Long ownerUserId) {
        User owner = userService.findUser(ownerUserId);
        GroupChat groupChat = new GroupChat();
        groupChat.setName(name.trim());
        groupChat.setOwner(owner);
        GroupChat saved = groupChatRepository.save(groupChat);

        GroupMembership membership = new GroupMembership();
        membership.setGroupChat(saved);
        membership.setUser(owner);
        membershipRepository.save(membership);

        return toResponse(saved);
    }

    public GroupResponse getGroup(Long id) {
        return toResponse(findGroup(id));
    }

    public List<GroupResponse> listGroups() {
        return groupChatRepository.findAll()
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public MemberResponse addMember(Long groupId, AddMemberRequest request) {
        GroupChat groupChat = findGroup(groupId);
        requireOwner(groupChat, request.getRequesterUserId());
        User user = userService.findUser(request.getUserId());
        GroupMembership existing = membershipRepository
                .findByGroupChatIdAndUserId(groupId, user.getId())
                .orElse(null);
        if (existing != null) {
            return toMemberResponse(existing);
        }
        GroupMembership membership = new GroupMembership();
        membership.setGroupChat(groupChat);
        membership.setUser(user);
        GroupMembership saved = membershipRepository.save(membership);
        return toMemberResponse(saved);
    }

    public void removeMember(Long groupId, Long userId) {
        GroupMembership membership = membershipRepository
                .findByGroupChatIdAndUserId(groupId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Membership not found"));
        membershipRepository.delete(membership);
    }

    public List<MemberResponse> listMembers(Long groupId) {
        findGroup(groupId);
        return membershipRepository.findByGroupChatId(groupId)
                .stream()
                .map(this::toMemberResponse)
                .collect(Collectors.toList());
    }

    public boolean isMember(Long groupId, Long userId) {
        return membershipRepository.existsByGroupChatIdAndUserId(groupId, userId);
    }

    public GroupChat findGroup(Long id) {
        return groupChatRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found"));
    }

    private GroupResponse toResponse(GroupChat groupChat) {
        return new GroupResponse(
                groupChat.getId(),
                groupChat.getName(),
                groupChat.getCreatedAt(),
                groupChat.getOwner().getId(),
                groupChat.getOwner().getUsername()
        );
    }

    private MemberResponse toMemberResponse(GroupMembership membership) {
        return new MemberResponse(
                membership.getId(),
                membership.getUser().getId(),
                membership.getUser().getUsername(),
                membership.getJoinedAt()
        );
    }

    private void requireOwner(GroupChat groupChat, Long requesterUserId) {
        if (!groupChat.getOwner().getId().equals(requesterUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the group owner can add members");
        }
    }
}
