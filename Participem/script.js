// SPDX-License-Identifier: AGPL-3.0-or-later
// Portada: l'alumnat entra amb el codi; les activitats del docent són enllaços directes.
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('student-join-form').addEventListener('submit', event => {
        event.preventDefault();
        const code = document.getElementById('session-code-input').value.trim().toUpperCase();
        if (!code) return;
        window.location.href = `activity.html?session=${encodeURIComponent(code)}&mode=guest`;
    });
});
