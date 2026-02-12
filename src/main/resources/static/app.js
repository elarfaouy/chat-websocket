let stompClient = null;
let currentUser = null;
let currentGroup = null;
let currentSubscription = null;

const state = {
    users: [],
    groups: [],
    members: [],
    messages: []
};

const el = {
    connectionStatus: document.getElementById("connectionStatus"),
    log: document.getElementById("log"),
    currentUser: document.getElementById("currentUser"),
    currentGroup: document.getElementById("currentGroup"),
    chatNotice: document.getElementById("chatNotice"),
    userSelect: document.getElementById("userSelect"),
    memberUserSelect: document.getElementById("memberUserSelect"),
    groupSelect: document.getElementById("groupSelect"),
    membersList: document.getElementById("membersList"),
    messages: document.getElementById("messages"),
    createUserForm: document.getElementById("createUserForm"),
    createGroupForm: document.getElementById("createGroupForm"),
    sendMessageForm: document.getElementById("sendMessageForm"),
    usernameInput: document.getElementById("usernameInput"),
    groupNameInput: document.getElementById("groupNameInput"),
    messageInput: document.getElementById("messageInput"),
    useUserButton: document.getElementById("useUserButton"),
    useGroupButton: document.getElementById("useGroupButton"),
    addMemberButton: document.getElementById("addMemberButton")
};

function log(message) {
    const now = new Date().toLocaleTimeString();
    el.log.textContent = `[${now}] ${message}\n` + el.log.textContent;
}

function setStatus(connected) {
    el.connectionStatus.textContent = connected ? "Connected" : "Disconnected";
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

function renderUsers() {
    el.userSelect.innerHTML = state.users
        .map(user => `<option value="${user.id}">${user.username} (#${user.id})</option>`)
        .join("");
    el.memberUserSelect.innerHTML = state.users
        .map(user => `<option value="${user.id}">${user.username} (#${user.id})</option>`)
        .join("");
}

function renderGroups() {
    el.groupSelect.innerHTML = state.groups
        .map(group => {
            const owner = group.ownerUsername ? `owner: ${group.ownerUsername}` : "owner: unknown";
            return `<option value="${group.id}">${group.name} (#${group.id}, ${owner})</option>`;
        })
        .join("");
}

function renderMembers() {
    if (!currentGroup) {
        el.membersList.textContent = "Select a group.";
        return;
    }
    if (state.members.length === 0) {
        el.membersList.textContent = "No members yet.";
        return;
    }
    el.membersList.innerHTML = state.members
        .map(member => `${member.username} (#${member.userId})`)
        .join("<br />");
}

function renderMessages() {
    if (!currentGroup) {
        el.messages.textContent = "Select a group to view messages.";
        return;
    }
    if (state.messages.length === 0) {
        if (el.chatNotice.textContent) {
            el.messages.textContent = "";
            return;
        }
        el.messages.textContent = "No messages yet.";
        return;
    }
    el.messages.innerHTML = state.messages
        .map(message => {
            const meta = `${message.senderUsername} • ${new Date(message.sentAt).toLocaleTimeString()}`;
            return `<div class="message"><div class="meta">${meta}</div><div>${escapeHtml(message.content)}</div></div>`;
        })
        .join("");
    el.messages.scrollTop = el.messages.scrollHeight;
}

function escapeHtml(value) {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
}

async function loadUsers() {
    state.users = await requestJson("/api/users");
    renderUsers();
}

async function loadGroups() {
    state.groups = await requestJson("/api/groups");
    renderGroups();
}

async function loadMembers(groupId) {
    state.members = await requestJson(`/api/groups/${groupId}/members`);
    renderMembers();
}

async function loadMessages(groupId) {
    if (!currentUser) {
        return;
    }
    state.messages = await requestJson(`/api/groups/${groupId}/messages?userId=${currentUser.id}&limit=50`);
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
    await loadGroups();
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
    updateMemberActions();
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
    const ownerLabel = group.ownerUsername ? `, owner: ${group.ownerUsername}` : "";
    el.currentGroup.textContent = `${group.name} (#${group.id}${ownerLabel})`;
    await loadMembers(group.id);
    updateMemberActions();
    if (!currentUser) {
        setChatNotice("Select a user to check chat access.");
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

function updateMemberActions() {
    el.addMemberButton.disabled = !currentUser || !currentGroup || !currentUserIsOwner();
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
        log("Current user is not a member of this group.");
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

function wireEvents() {
    el.createUserForm.addEventListener("submit", async event => {
        event.preventDefault();
        try {
            const username = el.usernameInput.value.trim();
            if (!username) {
                return;
            }
            const user = await createUser(username);
            el.usernameInput.value = "";
            el.userSelect.value = String(user.id);
        } catch (error) {
            log(error.message);
        }
    });

    el.useUserButton.addEventListener("click", async () => {
        const selected = state.users.find(user => String(user.id) === el.userSelect.value);
        if (!selected) {
            log("Select a user first.");
            return;
        }
        currentUser = selected;
        el.currentUser.textContent = `${selected.username} (#${selected.id})`;
        log(`Current user set: ${selected.username}`);
        if (currentGroup) {
            await openGroup(currentGroup);
        }
    });

    el.createGroupForm.addEventListener("submit", async event => {
        event.preventDefault();
        try {
            const name = el.groupNameInput.value.trim();
            if (!name) {
                return;
            }
            const group = await createGroup(name);
            if (!group) {
                return;
            }
            el.groupNameInput.value = "";
            el.groupSelect.value = String(group.id);
        } catch (error) {
            log(error.message);
        }
    });

    el.useGroupButton.addEventListener("click", async () => {
        const selected = state.groups.find(group => String(group.id) === el.groupSelect.value);
        if (!selected) {
            log("Select a group first.");
            return;
        }
        await openGroup(selected);
    });

    el.addMemberButton.addEventListener("click", async () => {
        try {
            if (!currentGroup) {
                log("Select a group first.");
                return;
            }
            if (!currentUserIsOwner()) {
                log("Only the group owner can add members.");
                return;
            }
            const userId = Number(el.memberUserSelect.value);
            if (!userId) {
                return;
            }
            await addMember(currentGroup.id, userId);
        } catch (error) {
            log(error.message);
        }
    });

    el.sendMessageForm.addEventListener("submit", event => {
        event.preventDefault();
        const content = el.messageInput.value.trim();
        if (!content) {
            return;
        }
        sendMessage(content);
        el.messageInput.value = "";
    });
}

async function init() {
    try {
        await loadUsers();
        await loadGroups();
        renderMembers();
        renderMessages();
        updateMemberActions();
        connectWebSocket();
        wireEvents();
    } catch (error) {
        log(error.message);
    }
}

init();
