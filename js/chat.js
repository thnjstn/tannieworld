let socket;

document.getElementById('join-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = document.getElementById('nickname').value.trim();

    socket = new WebSocket(`ws://${location.host}`);

    socket.onopen = () => {
        socket.send(JSON.stringify({ type: 'join', name }));
        document.getElementById('join-form').classList.add('hidden');
        document.getElementById('chat-room').classList.remove('hidden');
        document.getElementById('message-input').focus();
    };

    socket.onmessage = (event) => {
        appendMessage(JSON.parse(event.data));
    };
});

document.getElementById('message-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = document.getElementById('message-input');
    const text = input.value.trim();
    if (!text) return;

    socket.send(JSON.stringify({ type: 'message', text }));
    input.value = '';
});

function appendMessage(msg) {
    const messages = document.getElementById('messages');

    if (msg.type === 'system') {
        const div = document.createElement('div');
        div.className = 'system';
        div.textContent = msg.text;
        messages.appendChild(div);
    } else {
        const div = document.createElement('div');
        div.className = 'message';
        div.innerHTML =
            `<span class="name">${msg.name}</span> <span class="time">${msg.time}</span><br>` +
            escapeHtml(msg.text);
        messages.appendChild(div);
    }

    messages.scrollTop = messages.scrollHeight;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}