const express = require('express');
const fs = require('fs');
const path = require('path');
const { marked } = require('marked');
const { WebSocketServer, WebSocket } = require('ws');

const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname)));

app.get('/api/posts', (req, res) => {
    const postsDir = path.join(__dirname, 'posts');
    const files = fs.readdirSync(postsDir).filter(f => f.endsWith('.md'));

    const posts = files.map(file => {
        const raw = fs.readFileSync(path.join(postsDir, file), 'utf-8');
        const lines = raw.split('\n');
        const title = lines[0].replace(/^#\s*/, '').trim();
        const date = lines[1].replace(/^date:\s*/, '').trim();
        const body = lines.slice(2).join('\n').trim();

        return {
            title,
            date,
            html: marked.parse(body)
        };
    });

    posts.sort((a, b) => new Date(b.date) - new Date(a.date));
    res.json(posts);
});

const server = app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});

const wss = new WebSocketServer({ server });

function broadcast(message) {
    const data = JSON.stringify(message);
    for (const client of wss.clients) {
        if (client.readyState === WebSocket.OPEN) {
            client.send(data);
        }
    }
}

wss.on('connection', (socket) => {
    let nickname = 'Someone';

    socket.on('message', (raw) => {
        const msg = JSON.parse(raw);

        if (msg.type === 'join') {
            nickname = msg.name;
            broadcast({ type: 'system', text: `${nickname} joined the chat` });
        } else if (msg.type === 'message') {
            broadcast({
                type: 'message',
                name: nickname,
                text: msg.text,
                time: new Date().toLocaleTimeString()
            });
        }
    });

    socket.on('close', () => {
        broadcast({ type: 'system', text: `${nickname} left the chat` });
    });
});