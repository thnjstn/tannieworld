document.querySelectorAll('nav a').forEach(link => {
    const currentPage = location.pathname.split('/').pop();
    if (link.getAttribute('href') === currentPage) {
        link.classList.add('active');
    }
});