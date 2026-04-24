// Dark theme toggle
function toggleTheme() {
    const body = document.body;
    const isDarkTheme = body.classList.toggle('dark-theme');
    const button = event.target;
    button.textContent = isDarkTheme ? '☀️' : '🌙';

    // Save preference
    localStorage.setItem('theme', isDarkTheme ? 'dark' : 'light');
}

// Load theme preference
document.addEventListener('DOMContentLoaded', function() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-theme');
        const buttons = document.querySelectorAll('.theme-toggle');
        buttons.forEach(btn => btn.textContent = '☀️');
    }

    // Smooth scrolling
    const links = document.querySelectorAll('a[href^="#"]');

    links.forEach(link => {
        link.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            if (href !== '#' && href.startsWith('#')) {
                e.preventDefault();
                const target = document.querySelector(href);
                if (target) {
                    target.scrollIntoView({ behavior: 'smooth' });
                }
            }
        });
    });
});
