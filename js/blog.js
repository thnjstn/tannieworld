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