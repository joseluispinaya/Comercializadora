/**
 * El_Zero_Byte - Configuration & Theme Initialization
 * Executed early before CSS parsing to prevent theme flickering
 */
(function () {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-bs-theme', savedTheme);
})();

