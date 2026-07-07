/* =========================================================
   Resolve Rádio — Sincronização remota (servidor central)
   ---------------------------------------------------------
   Busca o "manifesto" (JSON) num servidor central para que as
   72 lojas sejam gerenciadas de um único lugar.

   Resiliência embutida:
     - Timeout na requisição (não trava se o servidor cair).
     - Cache offline em localStorage (usa o último manifesto válido).
     - Sempre falha em silêncio: se nada der certo, retorna null e o
       player continua com as playlists locais.
   ========================================================= */

const Remoto = (function () {
    'use strict';

    const CHAVE_CACHE = 'rsp_manifest_cache';
    const TIMEOUT_MS = 10000;

    // fetch com timeout via AbortController (com token da loja).
    function fetchComTimeout(url) {
        const controller = new AbortController();
        const id = window.setTimeout(function () { controller.abort(); }, TIMEOUT_MS);

        const headers =
            typeof ApiLoja !== 'undefined' ? ApiLoja.headersAuth({}) : {};

        return fetch(url, { cache: 'no-store', signal: controller.signal, headers: headers })
            .finally(function () { window.clearTimeout(id); });
    }

    function salvarCache(manifesto) {
        if (!CONFIG.remoto || !CONFIG.remoto.usarCacheOffline) return;
        try {
            localStorage.setItem(CHAVE_CACHE, JSON.stringify(manifesto));
        } catch (e) {
            // Armazenamento indisponível/cheio: ignore com segurança.
        }
    }

    function lerCache() {
        if (!CONFIG.remoto || !CONFIG.remoto.usarCacheOffline) return null;
        try {
            const bruto = localStorage.getItem(CHAVE_CACHE);
            return bruto ? JSON.parse(bruto) : null;
        } catch (e) {
            return null;
        }
    }

    // Busca o manifesto no servidor. Em caso de falha, tenta o cache.
    // Retorna o objeto do manifesto ou null.
    async function carregar() {
        const cfg = CONFIG.remoto;
        if (!cfg || !cfg.ativo || !cfg.url) return null;

        // Evita cache do navegador anexando um parâmetro anti-cache.
        const separador = cfg.url.indexOf('?') === -1 ? '?' : '&';
        const url = cfg.url + separador + '_ts=' + Date.now();

        try {
            const resp = await fetchComTimeout(url);

            // Sessão expirada/sem permissão → força novo login.
            if (resp.status === 401 || resp.status === 403) {
                if (typeof ApiLoja !== 'undefined') ApiLoja.sair();
                window.location.reload();
                return null;
            }

            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const manifesto = await resp.json();
            salvarCache(manifesto);
            return manifesto;
        } catch (e) {
            // Rede/servidor indisponível → tenta última programação salva.
            return lerCache();
        }
    }

    return { carregar: carregar };
})();
