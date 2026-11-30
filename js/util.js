// util.js - funcoes auxiliares

const Util = (() => {
    'use strict';

    // junta varios Int8Array em um so
    function concatBytes(...arrays) {
        const resultado = new Int8Array(arrays.reduce((soma, a) => soma + a.length, 0));
        let pos = 0;
        for (const a of arrays) {
            resultado.set(a, pos);
            pos += a.length;
        }
        return resultado;
    }

    // byte em hexadecimal sem sinal (00 a FF)
    function hex(b) {
        return (b & 0xff).toString(16).toUpperCase().padStart(2, '0');
    }

    // caractere ascii imprimivel do byte, ou '' se nao for imprimivel
    function caractere(b) {
        const u = b & 0xff;
        return u >= 32 && u < 127 ? String.fromCharCode(u) : '';
    }

    // hash SHA-256 do texto, em hexadecimal
    async function sha256Hex(texto) {
        if (!globalThis.crypto?.subtle) {
            throw new Error('crypto.subtle não está disponível neste navegador.');
        }
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
        return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    }

    // remove acentos, passa para minusculas e tira espacos das pontas
    function normalizar(texto) {
        return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    }

    function normalizarEmail(email) {
        return String(email).trim().toLowerCase();
    }

    // o LocalStorage so guarda texto: o vetor de bytes vira um JSON de inteiros
    function bytesParaTexto(bytes) {
        return JSON.stringify(Array.from(bytes));
    }

    function textoParaBytes(texto) {
        try {
            const arr = JSON.parse(texto);
            return Array.isArray(arr) ? Int8Array.from(arr) : null;
        } catch {
            return null;
        }
    }

    function escapeHtml(s) {
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    return { concatBytes, hex, caractere, sha256Hex, normalizar, normalizarEmail, bytesParaTexto, textoParaBytes, escapeHtml };
})();

if (typeof module !== 'undefined') module.exports = Util;
