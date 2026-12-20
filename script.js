const STORAGE_KEY = "liniya-messenger-v1";

const defaultChats = [
  {
    id: 1,
    name: "Мария",
    letter: "М",
    avatarClass: "",
    status: "в сети",
    time: "12:42",
    preview: "Тогда до встречи!",
    unread: 0,
    pinned: true,
    messages: [
      { text: "Привет! Как у тебя дела?", mine: false, time: "12:35" },
      { text: "Всё хорошо, спасибо. А у тебя?", mine: true, time: "12:38" },
      { text: "Тоже отлично! Может, встретимся сегодня?", mine: false, time: "12:40" },
      { text: "Давай, буду рад 🙂", mine: true, time: "12:41" },
      { text: "Тогда до встречи!", mine: false, time: "12:42" }
    ]
  },
  {
    id: 2,
    name: "Дмитрий",
    letter: "Д",
    avatarClass: "avatar-2",
    status: "был недавно",
    time: "11:18",
    preview: "Отправил тебе файл",
    unread: 2,
    pinned: false,
    messages: [
      { text: "Привет! Посмотри, пожалуйста, файл.", mine: false, time: "11:15" },
      { text: "Отправил тебе файл", mine: false, time: "11:18" }
    ]
  },
  {
    id: 3,
    name: "Команда",
    letter: "К",
    avatarClass: "avatar-3",
    status: "3 участника",
    time: "10:04",
    preview: "Ольга: Отличный план",
    unread: 0,
    pinned: true,
    messages: [
      { text: "Предлагаю созвониться завтра утром.", mine: false, time: "10:02" },
      { text: "Отличный план", mine: false, time: "10:04" }
    ]
  },
  {
    id: 4,
    name: "Ольга",
    letter: "О",
    avatarClass: "avatar-4",
    status: "была недавно",
    time: "Вчера",
    preview: "Спасибо за помощь!",
    unread: 0,
    pinned: false,
    messages: [
      { text: "Спасибо за помощь!", mine: false, time: "18:27" }
    ]
  },
  {
    id: 5,
    name: "Артём",
    letter: "А",
    avatarClass: "avatar-5",
    status: "не в сети",
    time: "Пн",
    preview: "Хорошо, договорились",
    unread: 0,
    pinned: false,
    messages: [
      { text: "Хорошо, договорились", mine: false, time: "16:50" }
    ]
  }
];

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.chats)) {
      return {
        chats: saved.chats,
        myName: saved.myName || "Алексей",
        darkMode: Boolean(saved.darkMode),
        sound: saved.sound !== false
      };
    }
  } catch (error) {
    console.warn("Не удалось загрузить сохранённые данные:", error);
  }

  return {
    chats: structuredClone(defaultChats),
    myName: "Алексей",
    darkMode: false,
    sound: true
  };
}

let state = loadState();
let chats = state.chats;
let myName = state.myName;
let activeChatId = chats[0]?.id ?? null;
let activeFilter = "all";
let toastTimer;

const messenger = document.querySelector("#messenger");
const chatList = document.querySelector("#chatList");
const messagesElement = document.querySelector("#messages");
const contactName = document.querySelector("#contactName");
const contactStatus = document.querySelector("#contactStatus");
const headerAvatar = document.querySelector("#headerAvatar");
const messageForm = document.querySelector("#messageForm");
const messageInput = document.querySelector("#messageInput");
const searchInput = document.querySelector("#searchInput");
const overlay = document.querySelector("#overlay");
const settingsModal = document.querySelector("#settingsModal");
const contextMenu = document.querySelector("#contextMenu");
const toast = document.querySelector("#toast");
const chatSearchBar = document.querySelector("#chatSearchBar");
const chatSearchInput = document.querySelector("#chatSearchInput");
const typingIndicator = document.querySelector("#typingIndicator");

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      chats,
      myName,
      darkMode: document.body.classList.contains("dark"),
      sound: document.querySelector("#soundToggle").checked
    }));
  } catch (error) {
    console.warn("Не удалось сохранить данные:", error);
  }
}

function getActiveChat() {
  return chats.find((chat) => chat.id === activeChatId);
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = String(value ?? "");
  return element.innerHTML;
}

function renderChatList(query = searchInput.value) {
  const normalizedQuery = query.trim().toLowerCase();

  let visibleChats = chats.filter((chat) => {
    const matchesSearch =
      chat.name.toLowerCase().includes(normalizedQuery) ||
      chat.preview.toLowerCase().includes(normalizedQuery);

    const matchesFilter =
      activeFilter === "all" ||
      (activeFilter === "unread" && chat.unread > 0) ||
      (activeFilter === "pinned" && chat.pinned);

    return matchesSearch && matchesFilter;
  });

  visibleChats.sort((a, b) => Number(b.pinned) - Number(a.pinned));

  if (!visibleChats.length) {
    chatList.innerHTML = '<p class="empty-state">Здесь пока ничего нет</p>';
    return;
  }

  chatList.innerHTML = visibleChats.map((chat) => `
    <button
      class="chat-item ${chat.id === activeChatId ? "active" : ""}"
      type="button"
      data-chat-id="${escapeHtml(chat.id)}"
      aria-label="Открыть чат: ${escapeHtml(chat.name)}"
    >
      <span class="avatar ${escapeHtml(chat.avatarClass)}">${escapeHtml(chat.letter)}</span>
      <span class="chat-preview">
        <span class="chat-preview-top">
          <strong>${escapeHtml(chat.name)}</strong>
          <time>${escapeHtml(chat.time)}</time>
        </span>
        <span class="chat-preview-bottom">
          <p>${escapeHtml(chat.preview)}</p>
          ${chat.pinned ? '<span class="pin-mark" title="Закреплено">◆</span>' : ""}
          ${chat.unread ? `<span class="unread">${chat.unread}</span>` : ""}
        </span>
      </span>
    </button>
  `).join("");
}

function renderMessages(searchTerm = "") {
  const chat = getActiveChat();

  if (!chat) {
    messagesElement.innerHTML = '<p class="empty-state">Выберите чат или создайте новый</p>';
    contactName.textContent = "Нет выбранного чата";
    contactStatus.textContent = "";
    return;
  }

  contactName.textContent = chat.name;
  contactStatus.textContent = chat.status || "личный чат";
  headerAvatar.textContent = chat.letter;
  headerAvatar.className = `avatar ${chat.avatarClass || ""}`;

  const normalizedTerm = searchTerm.trim().toLowerCase();
  const filteredMessages = chat.messages.filter((message) =>
    message.text.toLowerCase().includes(normalizedTerm)
  );

  const content = filteredMessages.map((message, index) => `
    <div class="message-row ${message.mine ? "mine" : ""}" data-message-index="${index}">
      <div class="message-bubble">
        <p>${escapeHtml(message.text)}</p>
        <time>${escapeHtml(message.time)}</time>
      </div>
    </div>
  `).join("");

  messagesElement.innerHTML = `
    <div class="date-divider">Сегодня</div>
    ${content || '<p class="empty-state">Сообщения не найдены</p>'}
  `;

  if (!normalizedTerm) {
    messagesElement.scrollTop = messagesElement.scrollHeight;
  }
}

function openChat(chatId) {
  activeChatId = Number(chatId);
  const chat = getActiveChat();

  if (!chat) return;

  chat.unread = 0;
  renderChatList();
  renderMessages();
  messenger.classList.add("chat-open");
  saveState();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove("hidden");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 2600);
}

function openSettings() {
  closeContextMenu();
  settingsModal.classList.remove("hidden");
  overlay.classList.remove("hidden");
}

function closeSettings() {
  settingsModal.classList.add("hidden");
  overlay.classList.add("hidden");
}

function closeContextMenu() {
  contextMenu.classList.add("hidden");
}

function showContextMenu(button, items) {
  const rect = button.getBoundingClientRect();
  contextMenu.innerHTML = items.map((item, index) => `
    <button type="button" data-menu-index="${index}" class="${item.danger ? "danger" : ""}">
      <span>${item.icon}</span>
      <span>${escapeHtml(item.label)}</span>
    </button>
  `).join("");

  contextMenu.style.left = `${Math.min(rect.right - 205, window.innerWidth - 215)}px`;
  contextMenu.style.top = `${Math.min(rect.bottom + 6, window.innerHeight - 190)}px`;
  contextMenu.classList.remove("hidden");

  contextMenu.querySelectorAll("[data-menu-index]").forEach((buttonElement) => {
    buttonElement.addEventListener("click", () => {
      const item = items[Number(buttonElement.dataset.menuIndex)];
      closeContextMenu();
      item.action();
    });
  });
}

function getTime() {
  return new Date().toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function playMessageSound() {
  if (!document.querySelector("#soundToggle").checked) return;

  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.035, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.12);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.12);
  } catch {
    // Звук может быть недоступен в некоторых браузерах.
  }
}

function createChat() {
  const name = prompt("Имя нового собеседника:");
  if (!name || !name.trim()) return;

  const cleanName = name.trim();

  if (chats.some((chat) => chat.name.toLowerCase() === cleanName.toLowerCase())) {
    showToast("Чат с таким именем уже есть");
    return;
  }

  const newChat = {
    id: Date.now(),
    name: cleanName,
    letter: cleanName.charAt(0).toUpperCase(),
    avatarClass: "avatar-6",
    status: "новый чат",
    time: "Сейчас",
    preview: "Начните переписку",
    unread: 0,
    pinned: false,
    messages: []
  };

  chats.unshift(newChat);
  activeFilter = "all";
  document.querySelectorAll(".filter-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.filter === "all");
  });

  openChat(newChat.id);
  showToast("Новый чат создан");
}

chatList.addEventListener("click", (event) => {
  const chatButton = event.target.closest("[data-chat-id]");
  if (chatButton) openChat(chatButton.dataset.chatId);
});

chatList.addEventListener("contextmenu", (event) => {
  const chatButton = event.target.closest("[data-chat-id]");
  if (!chatButton) return;

  event.preventDefault();
  const chat = chats.find((item) => item.id === Number(chatButton.dataset.chatId));
  if (!chat) return;

  showContextMenu(chatButton, [
    {
      icon: chat.pinned ? "◇" : "◆",
      label: chat.pinned ? "Открепить чат" : "Закрепить чат",
      action: () => {
        chat.pinned = !chat.pinned;
        renderChatList();
        saveState();
        showToast(chat.pinned ? "Чат закреплён" : "Чат откреплён");
      }
    },
    {
      icon: "✓",
      label: chat.unread ? "Отметить прочитанным" : "Отметить непрочитанным",
      action: () => {
        chat.unread = chat.unread ? 0 : 1;
        renderChatList();
        saveState();
        showToast("Статус чата обновлён");
      }
    },
    {
      icon: "⌫",
      label: "Очистить переписку",
      action: () => {
        if (!confirm(`Очистить переписку с «${chat.name}»?`)) return;
        chat.messages = [];
        chat.preview = "Переписка очищена";
        renderChatList();
        renderMessages();
        saveState();
        showToast("Переписка очищена");
      }
    },
    {
      icon: "×",
      label: "Удалить чат",
      danger: true,
      action: () => {
        if (!confirm(`Удалить чат «${chat.name}»?`)) return;
        chats = chats.filter((item) => item.id !== chat.id);
        activeChatId = chats[0]?.id ?? null;
        renderChatList();
        renderMessages();
        messenger.classList.remove("chat-open");
        saveState();
        showToast("Чат удалён");
      }
    }
  ]);
});

searchInput.addEventListener("input", () => renderChatList());

document.querySelectorAll(".filter-button").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter-button").forEach((item) => {
      item.classList.toggle("active", item === button);
    });
    renderChatList();
  });
});

messageForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const text = messageInput.value.trim();
  const chat = getActiveChat();
  if (!text || !chat) return;

  const time = getTime();
  chat.messages.push({ text, mine: true, time });
  chat.preview = text;
  chat.time = time;

  messageInput.value = "";
  renderMessages();
  renderChatList();
  saveState();
  playMessageSound();
});

document.querySelector("#newChatButton").addEventListener("click", createChat);

document.querySelector("#backButton").addEventListener("click", () => {
  messenger.classList.remove("chat-open");
});

document.querySelector("#settingsButton").addEventListener("click", openSettings);
document.querySelector("#profileButton").addEventListener("click", openSettings);
document.querySelector("#menuButton").addEventListener("click", openSettings);

document.querySelectorAll(".close-modal").forEach((button) => {
  button.addEventListener("click", closeSettings);
});

overlay.addEventListener("click", closeSettings);

document.querySelector("#themeToggle").addEventListener("change", (event) => {
  document.body.classList.toggle("dark", event.target.checked);
  saveState();
});

document.querySelector("#soundToggle").addEventListener("change", () => {
  saveState();
  showToast("Настройки звука сохранены");
});

document.querySelector("#editNameButton").addEventListener("click", () => {
  const nextName = prompt("Как вас называть?", myName);
  if (!nextName || !nextName.trim()) return;

  myName = nextName.trim();
  document.querySelector("#myNameLabel").textContent = myName;
  document.querySelector("#settingsName").textContent = myName;
  document.querySelector(".avatar-me").textContent = myName.charAt(0).toUpperCase();
  saveState();
  showToast("Имя профиля обновлено");
});

document.querySelector("#clearAllButton").addEventListener("click", () => {
  if (!confirm("Очистить сообщения во всех чатах? Это действие нельзя отменить.")) return;

  chats.forEach((chat) => {
    chat.messages = [];
    chat.preview = "Переписка очищена";
    chat.unread = 0;
  });

  renderChatList();
  renderMessages();
  saveState();
  showToast("Сообщения во всех чатах удалены");
});

document.querySelector("#chatMenuButton").addEventListener("click", (event) => {
  const chat = getActiveChat();
  if (!chat) return;

  showContextMenu(event.currentTarget, [
    {
      icon: "⌕",
      label: "Найти в переписке",
      action: () => {
        chatSearchBar.classList.remove("hidden");
        chatSearchInput.focus();
      }
    },
    {
      icon: chat.pinned ? "◇" : "◆",
      label: chat.pinned ? "Открепить чат" : "Закрепить чат",
      action: () => {
        chat.pinned = !chat.pinned;
        renderChatList();
        saveState();
        showToast(chat.pinned ? "Чат закреплён" : "Чат откреплён");
      }
    },
    {
      icon: "⌫",
      label: "Очистить переписку",
      action: () => {
        if (!confirm("Очистить переписку в этом чате?")) return;
        chat.messages = [];
        chat.preview = "Переписка очищена";
        renderMessages();
        renderChatList();
        saveState();
        showToast("Переписка очищена");
      }
    }
  ]);
});

document.querySelector("#searchInChatButton").addEventListener("click", () => {
  chatSearchBar.classList.toggle("hidden");
  if (!chatSearchBar.classList.contains("hidden")) chatSearchInput.focus();
});

document.querySelector("#closeChatSearch").addEventListener("click", () => {
  chatSearchInput.value = "";
  chatSearchBar.classList.add("hidden");
  renderMessages();
});

chatSearchInput.addEventListener("input", () => {
  renderMessages(chatSearchInput.value);
});

document.querySelector("#emojiButton").addEventListener("click", () => {
  const emojis = ["🙂", "😊", "😂", "❤️", "👍", "🎉"];
  const chosenEmoji = emojis[Math.floor(Math.random() * emojis.length)];
  messageInput.value += chosenEmoji;
  messageInput.focus();
});

document.querySelector("#attachButton").addEventListener("click", () => {
  showToast("Вложения доступны после подключения сервера");
});

document.addEventListener("click", (event) => {
  if (!event.target.closest("#contextMenu") &&
      !event.target.closest("#chatMenuButton") &&
      !event.target.closest("[data-chat-id]")) {
    closeContextMenu();
  }
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    searchInput.focus();
  }

  if (event.key === "Escape") {
    closeContextMenu();
    closeSettings();
  }
});

document.querySelector("#myNameLabel").textContent = myName;
document.querySelector("#settingsName").textContent = myName;
document.querySelector(".avatar-me").textContent = myName.charAt(0).toUpperCase();
document.querySelector("#themeToggle").checked = state.darkMode;
document.querySelector("#soundToggle").checked = state.sound;
document.body.classList.toggle("dark", state.darkMode);

renderChatList();
renderMessages();