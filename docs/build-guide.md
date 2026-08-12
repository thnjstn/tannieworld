# tannieworld — Step-by-Step Build Guide

Build a 3-page website from scratch: a **home page**, a **blog** (posts stored as files), and a **real-time chat** (people can actually talk to each other). No frameworks — just plain HTML, CSS, JS, and a small Node.js server.

> **How to use this guide:** do the steps in order. Each step is copy-paste-ready code. After each block, a short note explains what it does. When you finish a step, tick the box.

---

## What we're building

| Page        | File         | What it does                                   |
| ----------- | ------------ | ---------------------------------------------- |
| Home        | `index.html` | Intro text + links to the other two pages      |
| Blog        | `blog.html`  | Loads posts from the server, newest first      |
| Chat        | `chat.html`  | Real-time messaging between visitors           |

Two pieces of software are involved in every website:

1. **The client** — the HTML/CSS/JS that runs in the visitor's browser. (This is the "basic HTML, CSS and JS" part.)
2. **The server** — a Node.js program (`server.js`) that runs on your machine. It serves your files to browsers and does the two things a static site can't: read your blog posts and relay chat messages instantly.

That's the whole architecture. The browser loads your pages, and every visitor's browser talks to the same server.

---

## 0. Setup (once)

- Install **VS Code** (free) from code.visualstudio.com
- Install **Node.js** from nodejs.org (the LTS version; gives you `npm`)
- Open the project folder in VS Code: `File > Open Folder`
- Open the built-in terminal: `Terminal > New Terminal` — every command below goes in here

Check it's all working:

```powershell
node --version
npm --version
```

Both should print a version number (not an error).

---

## 1. File structure

Your project should look like this (the folders already exist in this repo — create any that are missing):

```
tannieworld/
├── package.json          ← created in Step 2 (list of dependencies + start command)
├── server.js             ← the server (Steps 3–5)
├── index.html            ← home page (Step 6)
├── blog.html             ← blog page (Step 7)
├── chat.html             ← chat page (Step 8)
├── css/style.css         ← shared styles for all 3 pages (Step 9)
├── js/
│   ├── main.js           ← shared page logic (Step 10)
│   ├── blog.js           ← blog logic (Step 10)
│   └── chat.js           ← chat logic (Step 10)
├── posts/                ← blog posts as .md files (Step 11)
├── assets/
│   ├── img/              ← your images
│   └── icons/            ← your icons
├── docs/
│   └── build-guide.md    ← this file
└── .gitignore            ← already present, leave it alone
```

**Why this structure:** all three pages share one stylesheet (`style.css`) — you won't repeat the nav bar or color scheme. `posts/` is deliberately separate so your blog content lives apart from the code. Client JavaScript is split by page so `chat.html` doesn't load blog code it doesn't need.

---

## 2. Create `package.json`

This file tells Node which third-party libraries your project uses, and defines the `npm start` command.

**File:** `package.json`

```json
{
  "name": "tannieworld",
  "version": "1.0.0",
  "description": "A 3-page site: home, blog, and real-time chat",
  "main": "server.js",
  "scripts": {
    "start": "node server.js"
  },
  "dependencies": {
    "express": "^4.19.2",
    "ws": "^8.18.0",
    "marked": "^12.0.2"
  }
}
```

What the three dependencies do:

| Library   | Job                                                                 |
| --------- | ------------------------------------------------------------------- |
| `express` | Serves your HTML/CSS/JS files and handles the blog API cleanly      |
| `ws`      | WebSocket support — the tech behind real-time chat (a permanent two-way connection) |
| `marked`  | Converts markdown (your blog posts) into HTML                       |

Now install them (this creates the `node_modules/` folder — it's git-ignored, never commit it):

```powershell
npm install
```

You should see output ending with something like `added 63 packages`. Test the start command later once `server.js` exists — `npm start` will fail until then.

---

## 3. Serve static files (first part of `server.js`)

**File:** `server.js` — create it and start with this:

```js
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname)));

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
```

**What it does:**
- `require('express')` loads the express library
- `express.static(...)` tells express to serve any file in the project folder as-is — `index.html`, `css/style.css`, your images, everything
- `app.listen(PORT, ...)` starts the server on port 3000

**Test it:** run `npm start`, then open `http://localhost:3000`. You'll see whatever `index.html` contains — an error page until Step 6, because the current `index.html` is a placeholder. Stop the server with `Ctrl+C` before editing.

```diff
[ ] Step 3 done
```

---

## 4. The blog API (add to `server.js`)

Add this between the `express.static(...)` line and the `app.listen(...)` line:

```js
app.get('/api/posts', (req, res) => {
  const postsDir = path.join(__dirname, 'posts');
  const files = fs.readdirSync(postsDir).filter(f => f.endsWith('.md'));

  const posts = files.map(file => {
    const raw = fs.readFileSync(path.join(postsDir, file), 'utf8');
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
```

Also add `marked` to the requires at the top of the file:

```js
const { marked } = require('marked');
```

**What it does:** when the browser calls `GET /api/posts`, the server:
1. Lists every `.md` file in `posts/`
2. Reads each one and splits it into lines: **line 1** = title (a `# ` heading), **line 2** = date, **everything after** = post body
3. Converts the body from markdown to HTML with `marked`
4. Sorts newest first and returns the whole thing as JSON

This is the format every post must follow — remember it for Step 11:

```
# Post Title
date: 2026-08-12

Body in markdown here...
```

**Test it (step 11 required):** once a post exists, run `npm start`, open `http://localhost:3000/api/posts`, and you'll see the raw JSON in your browser.

```diff
[ ] Step 4 done
```

---

## 5. The chat relay (add to `server.js`)

First, add `ws` to the requires at the top:

```js
const { WebSocketServer, WebSocket } = require('ws');
```

Now restructure the end of the file. The chat needs the `http.Server` object from `app.listen`, not just the port. Replace your current `app.listen(...)` block starting at `server.js` with:

```js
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
```

**What it does:**
- The WebSocket server shares the same port as your website (one URL for everything)
- `broadcast()` sends a message to **every** connected visitor — that's the relay
- When someone joins, we remember their nickname and announce it
- Each chat message is re-sent to everyone with the sender's name and current time
- When a browser closes, a "left the chat" notice goes out

`server.js` is complete now. Full picture of what it does:

| Request/Connection              | Result                                  |
| ------------------------------- | --------------------------------------- |
| Browser asks for `index.html`   | Serve the file (express static)         |
| Browser calls `/api/posts`      | Return blog posts as JSON               |
| Browser opens a WebSocket       | Becomes a chat participant              |

```diff
[ ] Step 5 done
```

---

## 6. Home page — `index.html`

**File:** `index.html` (replace the placeholder content):

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>tannieworld</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
    <nav>
        <a href="index.html" data-nav="home">Home</a>
        <a href="blog.html" data-nav="blog">Blog</a>
        <a href="chat.html" data-nav="chat">Chat</a>
    </nav>

    <main>
        <h1>Welcome to tannieworld</h1>
        <p>This is my little corner of the internet.</p>
        <p>Read my <a href="blog.html">blog</a> or come say hi in the <a href="chat.html">chat</a>.</p>
    </main>

    <script src="js/main.js"></script>
</body>
</html>
```

Note the pattern, which all three pages share:
- `<link rel="stylesheet" href="css/style.css">` in `<head>` — loads the shared styles
- One `<nav>` with the same three links on every page
- `<script>` tags at the **end** of `<body>`, so the page HTML exists by the time the JS runs

```diff
[ ] Step 6 done
```

---

## 7. Blog page — `blog.html`

**File:** `blog.html` (currently empty — fill it):

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Blog | tannieworld</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
    <nav>
        <a href="index.html" data-nav="home">Home</a>
        <a href="blog.html" data-nav="blog">Blog</a>
        <a href="chat.html" data-nav="chat">Chat</a>
    </nav>

    <main>
        <h1>Blog</h1>
        <div id="posts"></div>
    </main>

    <script src="js/blog.js"></script>
</body>
</html>
```

The whole page is just a `<div id="posts">` container — `blog.js` fills it with posts later.

```diff
[ ] Step 7 done
```

---

## 8. Chat page — `chat.html`

**File:** `chat.html` (currently empty — fill it):

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Chat | tannieworld</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
    <nav>
        <a href="index.html" data-nav="home">Home</a>
        <a href="blog.html" data-nav="blog">Blog</a>
        <a href="chat.html" data-nav="chat">Chat</a>
    </nav>

    <main class="chat-layout">
        <h1>Chat</h1>

        <form id="join-form">
            <input type="text" id="nickname" placeholder="Pick a nickname" required>
            <button type="submit">Join chat</button>
        </form>

        <section id="chat-room" class="hidden">
            <div id="messages"></div>
            <form id="message-form">
                <input type="text" id="message-input" placeholder="Type a message..." required>
                <button type="submit">Send</button>
            </form>
        </section>
    </main>

    <script src="js/chat.js"></script>
</body>
</html>
```

Two stages: first the **join form** (pick a nickname), then the **chat room** (message history + input). The `.hidden` class (added in Step 9) keeps the chat room invisible until you join.

```diff
[ ] Step 8 done
```

---

## 9. Shared styles — `css/style.css`

**File:** `css/style.css` (currently empty — fill it):

```css
* { box-sizing: border-box; margin: 0; padding: 0; }

body {
    font-family: system-ui, -apple-system, sans-serif;
    color: #1f2937;
    background: #f9fafb;
}

nav {
    display: flex;
    gap: 1rem;
    background: #111827;
    padding: 1rem 2rem;
}

nav a {
    color: #e5e7eb;
    text-decoration: none;
    padding: 0.5rem 1rem;
    border-radius: 6px;
}

nav a:hover { background: #374151; }
nav a.active { background: #1d4ed8; }

main {
    max-width: 700px;
    margin: 2rem auto;
    padding: 0 1rem;
}

h1 { font-size: 2rem; margin-bottom: 1rem; }

/* Blog */
.post {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1.5rem;
    margin-bottom: 1.5rem;
}

.post-date {
    color: #6b7280;
    font-size: 0.875rem;
    margin-bottom: 0.75rem;
}

.post-body { line-height: 1.6; }

/* Chat */
.hidden { display: none; }

#join-form, #message-form {
    display: flex;
    gap: 0.5rem;
    margin-bottom: 1rem;
}

input {
    flex: 1;
    padding: 0.6rem 0.75rem;
    border: 1px solid #d1d5db;
    border-radius: 6px;
}

button {
    padding: 0.6rem 1.25rem;
    background: #1d4ed8;
    color: white;
    border: none;
    border-radius: 6px;
    cursor: pointer;
}

button:hover { background: #1e40af; }

.chat-layout { max-width: 600px; }

#messages {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1rem;
    height: 50vh;
    overflow-y: auto;
    margin-bottom: 1rem;
}

.message { margin-bottom: 0.5rem; }
.message .name { font-weight: 600; color: #1d4ed8; }
.message .time { font-size: 0.75rem; color: #9ca3af; }
.system { font-style: italic; color: #6b7280; text-align: center; margin: 0.5rem 0; font-size: 0.875rem; }
```

Sections, in order: reset → basics → nav → page layout → blog → chat. `.hidden` is the class that keeps the chat room off-screen until you join. Play with the colors later — the structure is what matters.

```diff
[ ] Step 9 done
```

---

## 10. Client JavaScript — `js/`

### `js/main.js` (shared — highlights the nav link for the page you're on)

```js
document.querySelectorAll('nav a').forEach(link => {
    const currentPage = location.pathname.split('/').pop();
    if (link.getAttribute('href') === currentPage) {
        link.classList.add('active');
    }
});
```

This is the only client JS loaded by all three pages — it finds the nav link matching the current file (e.g. `blog.html`) and highlights it with the `.active` style.

### `js/blog.js` (blog page — fetches posts and renders them)

```js
async function loadPosts() {
    const response = await fetch('/api/posts');
    const posts = await response.json();

    const container = document.getElementById('posts');
    container.innerHTML = posts.map(post => `
        <article class="post">
            <h2>${post.title}</h2>
            <p class="post-date">${post.date}</p>
            <div class="post-body">${post.html}</div>
        </article>
    `).join('');
}

loadPosts();
```

**How it works:** `fetch('/api/posts')` asks the server for the posts as JSON. Each post becomes one `<article class="post">` card: title, date, and the already-rendered markdown body. Because the server sorted by date, the newest post is on top.

### `js/chat.js` (chat page — the WebSocket client)

```js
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
```

**How it works:**
- Submitting the join form opens a WebSocket to the server; once open, it sends a `join` message and swaps the visible sections
- Submitting the message form sends `{ type: 'message', text }` to the server, which rebroadcasts it to everyone (including you)
- `appendMessage` draws each incoming message; system notices (joined/left) get italic styling
- **Security note:** `escapeHtml()` is important — without it, someone could type HTML into the chat and break the page for everyone (that's called an XSS attack). Never inject raw user text into the page.

```diff
[ ] Step 10 done
```

---

## 11. Your first blog post — `posts/2026-08-12-hello-world.md`

**File:** `posts/2026-08-12-hello-world.md` (create it):

```markdown
# Hello, World!
date: 2026-08-12

Welcome to my **first blog post**! This site was built with plain HTML, CSS and JavaScript on the front, and a small Node.js server in the back.

## Why this blog exists

I wanted a place to write things down, and I learned a lot building this site:

- How to serve files with Express
- How a blog can read posts from files instead of hardcoding them in HTML
- How WebSockets make real-time chat possible

## How to add a new post

1. Create a new file in the `posts/` folder
2. Make the **first line** a `# ` heading (that's the title)
3. Second line: `date: YYYY-MM-DD`
4. Write the rest in markdown
5. Refresh the blog page — done!

*— tannie*
```

**The format, once more — it must match what `server.js` parses:**

```
line 1: # Title
line 2: date: YYYY-MM-DD
line 3+: markdown body
```

**To publish a new post, do exactly this:**

1. `Ctrl+C` to stop the server (or leave it running — posts are read on each request, no restart needed!)
2. Create `posts/your-post-name.md`
3. Write the title, date, body in the format above
4. Refresh `blog.html` — the post appears automatically, no HTML editing, no server restart

```diff
[ ] Step 11 done
```

---

## 12. Run it all

Start the server:

```powershell
npm start
```

You should see: `Server running at http://localhost:3000`

### Test checklist

- [ ] `http://localhost:3000` shows the home page with the nav bar
- [ ] Nav highlights the page you're on
- [ ] `http://localhost:3000/blog` shows your "Hello, World!" post
- [ ] `http://localhost:3000/api/posts` in the browser shows raw JSON (title, date, html)
- [ ] **Chat test:** open `http://localhost:3000/chat` in *two* browser windows (or two devices on the same network, using your computer's IP address instead of `localhost`). Join as two different names — messages you send in one window appear instantly in the other. Close one window and the other shows a "left the chat" notice.
- [ ] Refresh the blog page after adding a second post — it appears at the top

**Stop the server** with `Ctrl+C` in the terminal. (Double-clicking `index.html` won't work anymore — the blog and chat need the server running.)

---

## Troubleshooting

| Problem | Fix |
| ------- | --- |
| `npm start` says `'npm' is not recognized` | Node.js isn't installed (or restart the terminal after installing) |
| `Cannot find module 'express'` | You haven't run `npm install`, or ran it before `package.json` existed |
| `EADDRINUSE: address already in use :::3000` | An old server is still running — another terminal window? Stop it, or pick a different `PORT` number |
| Blog page shows nothing | Check `posts/` has a `.md` file, and that line 1 starts with `# ` and line 2 with `date:`. Open `http://localhost:3000/api/posts` to see if the server returns data |
| Chat connects but messages don't appear | Open the browser console (F12) and look for errors; make sure you're browsing over `http://localhost:3000` and not opening `chat.html` directly |
| Posts don't show markdown formatting | `marked` isn't in `package.json` — reinstall with `npm install marked` |
| Server crash loop | Read the red error text in the terminal; report it and re-check the file it points to |

---

## Next steps (when you're ready)

1. **Deploy it** — this site *needs* the server, so free static hosts (GitHub Pages) won't work. Try Render, Railway, or Fly.io — they run Node servers for free and give you a public URL
2. **Chat improvements** — multiple rooms, private messages, message history stored to a file
3. **Blog improvements** — post tags, an RSS feed, images in posts (they already work: reference `/assets/img/...` from markdown)
4. **Style it** — everything lives in `css/style.css`; try fonts from Google Fonts, a dark theme, or your own colors
5. **Make it yours** — update the nav links, add an `about.html` page (same pattern), replace the sample content