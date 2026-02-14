// Updated UI flow for sidebar layout
let stompClient = null;
let currentUser = null;
let currentGroup = null;
let currentSubscription = null;

const state = {
    users: [],
    groups: [],
    myGroups: [],
    members: [],
    messages: []
};

const el = {
    connectionStatus: document.getElementById("connectionStatus"),
    log: document.getElementById("log"),
    userSelect: document.getElementById("userSelect"),
    welcomeBlock: document.getElementById("welcomeBlock"),
    currentUserName: document.getElementById("currentUserName"),
    groupList: document.getElementById("groupList"),
    createUserForm: document.getElementById("createUserForm"),
    createGroupForm: document.getElementById("createGroupForm"),
    createGroupBtn: document.getElementById("createGroupBtn"),
    usernameInput: document.getElementById("usernameInput"),
    groupNameInput: document.getElementById("groupNameInput"),
    mainPlaceholder: document.getElementById("mainPlaceholder"),
    chatContainer: document.getElementById("chatContainer"),
    chatGroupName: document.getElementById("chatGroupName"),
    chatOwnerLabel: document.getElementById("chatOwnerLabel"),
    chatNotice: document.getElementById("chatNotice"),
    messages: document.getElementById("messages"),
    sendMessageForm: document.getElementById("sendMessageForm"),
    messageInput: document.getElementById("messageInput"),
    membersList: document.getElementById("membersList"),
    addMemberSection: document.getElementById("addMemberSection"),
    memberUserSelect: document.getElementById("memberUserSelect"),
    addMemberButton: document.getElementById("addMemberButton")
};

function log(message) {
    const now = new Date().toLocaleTimeString();
    el.log.textContent = `[${now}] ${message}\n` + el.log.textContent;
}

function setStatus(connected) {
    el.connectionStatus.textContent = connected ? "Online" : "Offline";
    el.connectionStatus.classList.toggle("badge-on", connected);
    el.connectionStatus.classList.toggle("badge-off", !connected);
}

async function requestJson(url, options = {}) {
    const response = await fetch(url, options);
    if (!response.ok) {
        const text = await response.text();
        throw new Error(text || `Request failed: ${response.status}`);
    }
    if (response.status === 204) {
        return null;
    }
    return response.json();
}

function escapeHtml(value) {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
}

function renderUserSelect() {
    el.userSelect.innerHTML = '<option value="">-- Select user --</option>' +
        state.users.map(user => `<option value="${user.id}">${user.username}</option>`).join("");
}

function renderMemberUserSelect() {
    el.memberUserSelect.innerHTML = state.users
        .map(user => `<option value="${user.id}">${user.username}</option>`)
        .join("");
}

function renderMyGroups() {
    if (state.myGroups.length === 0) {
        el.groupList.innerHTML = '<p class="empty-hint">No groups yet.</p>';
        return;
    }
    el.groupList.innerHTML = state.myGroups.map(group => {
        const activeClass = currentGroup && currentGroup.id === group.id ? " active" : "";
        return `<div class="group-item${activeClass}" data-id="${group.id}">${escapeHtml(group.name)}</div>`;
    }).join("");

    el.groupList.querySelectorAll(".group-item").forEach(item => {
        item.addEventListener("click", () => {
            const groupId = Number(item.dataset.id);
            const group = state.myGroups.find(g => g.id === groupId);
            if (group) {
                openGroup(group);
            }
        });
    });
}

function renderMembers() {
    if (state.members.length === 0) {
        el.membersList.innerHTML = '<span class="empty-hint">No members.</span>';
        return;
    }
    el.membersList.innerHTML = state.members.map(member => {
        const ownerBadge = currentGroup && currentGroup.ownerId === member.userId
            ? '<span class="owner-badge">Owner</span>'
            : '';
        return `<div class="member-item">${escapeHtml(member.username)}${ownerBadge}</div>`;
    }).join("");
}

function renderMessages() {
    if (state.messages.length === 0) {
        el.messages.innerHTML = '<span class="empty-hint">No messages yet.</span>';
        return;
    }
    el.messages.innerHTML = state.messages.map(message => {
        const meta = `${escapeHtml(message.senderUsername)} • ${new Date(message.sentAt).toLocaleTimeString()}`;
        return `<div class="message"><div class="meta">${meta}</div><div class="content">${escapeHtml(message.content)}</div></div>`;
    }).join("");
    el.messages.scrollTop = el.messages.scrollHeight;
}

async function loadUsers() {
    state.users = await requestJson("/api/users");
    renderUserSelect();
    renderMemberUserSelect();
}

async function loadGroups() {
    state.groups = await requestJson("/api/groups");
}

async function loadMyGroupsFromMemberships() {
    if (!currentUser) {
        state.myGroups = [];
        renderMyGroups();
        return;
    }
    const allGroups = await requestJson("/api/groups");
    state.groups = allGroups;
    const myGroupIds = [];
    for (const group of allGroups) {
        const members = await requestJson(`/api/groups/${group.id}/members`);
        if (members.some(m => m.userId === currentUser.id)) {
            myGroupIds.push(group.id);
        }
    }
    state.myGroups = allGroups.filter(g => myGroupIds.includes(g.id));
    renderMyGroups();
}

async function loadMembers(groupId) {
    state.members = await requestJson(`/api/groups/${groupId}/members`);
    renderMembers();
}

async function loadMessages(groupId) {
    if (!currentUser) {
        return;
    }
    try {
        state.messages = await requestJson(`/api/groups/${groupId}/messages?userId=${currentUser.id}&limit=50`);
    } catch {
        state.messages = [];
    }
    renderMessages();
}

async function createUser(username) {
    const user = await requestJson("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username })
    });
    log(`User created: ${user.username}`);
    await loadUsers();
    return user;
}

async function createGroup(name) {
    if (!currentUser) {
        log("Select a user before creating a group.");
        return null;
    }
    const group = await requestJson("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, ownerUserId: currentUser.id })
    });
    log(`Group created: ${group.name}`);
    await loadMyGroupsFromMemberships();
    return group;
}

async function addMember(groupId, userId) {
    if (!currentUser) {
        log("Select a user before adding members.");
        return;
    }
    const member = await requestJson(`/api/groups/${groupId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, requesterUserId: currentUser.id })
    });
    log(`Member added: ${member.username}`);
    await loadMembers(groupId);
}

function connectWebSocket() {
    const socket = new SockJS("/ws");
    stompClient = Stomp.over(socket);
    stompClient.debug = null;
    stompClient.connect({}, () => {
        setStatus(true);
        log("WebSocket connected");
        if (currentGroup && currentUserIsMember()) {
            subscribeToGroup(currentGroup.id);
        }
    }, (error) => {
        setStatus(false);
        log(`WebSocket error: ${error}`);
    });
}

function subscribeToGroup(groupId) {
    if (!stompClient || !stompClient.connected) {
        return;
    }
    if (currentSubscription) {
        currentSubscription.unsubscribe();
    }
    currentSubscription = stompClient.subscribe(`/topic/groups/${groupId}`, message => {
        const payload = JSON.parse(message.body);
        if (!currentGroup || payload.groupId !== currentGroup.id) {
            return;
        }
        state.messages.push(payload);
        renderMessages();
    });
}

async function openGroup(group) {
    currentGroup = group;
    renderMyGroups();
    el.mainPlaceholder.style.display = "none";
    el.chatContainer.style.display = "flex";
    el.chatGroupName.textContent = group.name;
    el.chatOwnerLabel.textContent = group.ownerUsername ? `Owner: ${group.ownerUsername}` : "";
    await loadMembers(group.id);
    updateAddMemberVisibility();
    if (!currentUser) {
        setChatNotice("Select a user to chat.");
        clearMessages();
        return;
    }
    if (!currentUserIsMember()) {
        setChatNotice("You are not a member of this group.");
        clearMessages();
        return;
    }
    setChatNotice("");
    await loadMessages(group.id);
    subscribeToGroup(group.id);
}

function currentUserIsMember() {
    if (!currentUser || !currentGroup) {
        return false;
    }
    return state.members.some(member => member.userId === currentUser.id);
}

function currentUserIsOwner() {
    if (!currentUser || !currentGroup) {
        return false;
    }
    return currentGroup.ownerId === currentUser.id;
}

function updateAddMemberVisibility() {
    el.addMemberSection.style.display = currentUserIsOwner() ? "flex" : "none";
}

function setChatNotice(message) {
    el.chatNotice.textContent = message;
    el.sendMessageForm.querySelector("button").disabled = Boolean(message);
    el.messageInput.disabled = Boolean(message);
}

function clearMessages() {
    state.messages = [];
    renderMessages();
    if (currentSubscription) {
        currentSubscription.unsubscribe();
        currentSubscription = null;
    }
}

function sendMessage(content) {
    if (!currentUser || !currentGroup) {
        log("Select a user and group before sending.");
        return;
    }
    if (!currentUserIsMember()) {
        log("You are not a member of this group.");
        return;
    }
    if (!stompClient || !stompClient.connected) {
        log("WebSocket not connected.");
        return;
    }
    stompClient.send(`/app/groups/${currentGroup.id}/send`, {}, JSON.stringify({
        senderUsername: currentUser.username,
        content
    }));
}

function onUserSelected() {
    const userId = Number(el.userSelect.value);
    if (!userId) {
        currentUser = null;
        el.welcomeBlock.style.display = "none";
        el.createGroupBtn.disabled = true;
        state.myGroups = [];
        renderMyGroups();
        closeChat();
        return;
    }
    currentUser = state.users.find(u => u.id === userId);
    el.currentUserName.textContent = currentUser.username;
    el.welcomeBlock.style.display = "block";
    el.createGroupBtn.disabled = false;
    log(`Logged in as ${currentUser.username}`);
    loadMyGroupsFromMemberships();
    if (currentGroup) {
        openGroup(currentGroup);
    }
}

function closeChat() {
    el.mainPlaceholder.style.display = "flex";
    el.chatContainer.style.display = "none";
    currentGroup = null;
    state.members = [];
    state.messages = [];
}

function wireEvents() {
    el.userSelect.addEventListener("change", onUserSelected);

    el.createUserForm.addEventListener("submit", async event => {
        event.preventDefault();
        try {
            const username = el.usernameInput.value.trim();
            if (!username) return;
            await createUser(username);
            el.usernameInput.value = "";
        } catch (error) {
            log(error.message);
        }
    });

    el.createGroupForm.addEventListener("submit", async event => {
        event.preventDefault();
        try {
            const name = el.groupNameInput.value.trim();
            if (!name) return;
            const group = await createGroup(name);
            if (group) {
                el.groupNameInput.value = "";
                openGroup(group);
            }
        } catch (error) {
            log(error.message);
        }
    });

    el.addMemberButton.addEventListener("click", async () => {
        try {
            if (!currentGroup) return;
            if (!currentUserIsOwner()) {
                log("Only the owner can add members.");
                return;
            }
            const userId = Number(el.memberUserSelect.value);
            if (!userId) return;
            await addMember(currentGroup.id, userId);
        } catch (error) {
            log(error.message);
        }
    });

    el.sendMessageForm.addEventListener("submit", event => {
        event.preventDefault();
        const content = el.messageInput.value.trim();
        if (!content) return;
        sendMessage(content);
        el.messageInput.value = "";
    });
}

async function init() {
    try {
        await loadUsers();
        await loadGroups();
        renderMyGroups();
        connectWebSocket();
        wireEvents();
    } catch (error) {
        log(error.message);
    }
}

init();
