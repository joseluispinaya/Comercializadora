/**
 * ==========================================================================
 * El_Zero_Byte - Custom Template Scripts
 * ==========================================================================
 */

(function ($) {
    'use strict';

    // --------------------------------------------------------------------------
    // Theme Management (Modo Oscuro / Claro)
    // --------------------------------------------------------------------------
    const THEME_STORAGE_KEY = 'theme';

    function getSavedTheme() {
        return localStorage.getItem(THEME_STORAGE_KEY) || 'light';
    }

    function applyTheme(theme) {
        $('html').attr('data-bs-theme', theme);
        $('#theme-toggle').prop('checked', theme === 'dark');
    }

    // Aplicar tema inmediatamente si no se había aplicado
    const initialTheme = getSavedTheme();
    document.documentElement.setAttribute('data-bs-theme', initialTheme);

    $(function () {
        // Sincronizar el checkbox al cargar el DOM
        applyTheme(getSavedTheme());

        // Evento para alternar tema
        $('#theme-toggle').on('change', function () {
            const isDark = $(this).is(':checked');
            const newTheme = isDark ? 'dark' : 'light';
            localStorage.setItem(THEME_STORAGE_KEY, newTheme);
            applyTheme(newTheme);
        });

        // --------------------------------------------------------------------------
        // Sidenav Control (Desktop & Mobile)
        // --------------------------------------------------------------------------
        const $body = $('body');

        $('#sidebar-toggle').on('click', function (e) {
            e.preventDefault();
            if (window.innerWidth >= 768) {
                // Escritorio: contraer o expandir
                $body.toggleClass('sidenav-toggled');
            } else {
                // Móvil: mostrar u ocultar offcanvas
                $body.toggleClass('sidebar-mobile-show');
            }
        });

        // Cerrar menú móvil al hacer clic en el backdrop o fuera del menú
        $(document).on('click', '.sidebar-backdrop', function () {
            $body.removeClass('sidebar-mobile-show');
        });

        // Al hacer clic en un submenú cuando el sidebar está contraído en escritorio, expandir automáticamente
        $('#sidebar [data-bs-toggle="collapse"]').on('click', function () {
            if (window.innerWidth >= 768 && $body.hasClass('sidenav-toggled')) {
                $body.removeClass('sidenav-toggled');
            }
        });

        // Ajuste reactivo al redimensionar la ventana
        $(window).on('resize', function () {
            if (window.innerWidth >= 768 && $body.hasClass('sidebar-mobile-show')) {
                $body.removeClass('sidebar-mobile-show');
            }
        });

    });

})(jQuery);
