/* =========================================================
   Resolve Rádio — API da Loja (login, token, heartbeat)
   ---------------------------------------------------------
   Camada fina de comunicação com o backend. O token JWT da
   loja é guardado no localStorage e enviado nas requisições.
   ========================================================= */

const ApiLoja = (function () {
    'use strict';

    const CHAVE_TOKEN = 'rsp_loja_token';
    const CHAVE_INFO = 'rsp_loja_info';

    function base() {
        return (CONFIG.api && CONFIG.api.base) || '/api';
    }

    function getToken() {
        try { return localStorage.getItem(CHAVE_TOKEN); } catch (e) { return null; }
    }
    function setToken(token) {
        try { localStorage.setItem(CHAVE_TOKEN, token); } catch (e) {}
    }
    function getInfo() {
        try { return JSON.parse(localStorage.getItem(CHAVE_INFO) || 'null'); } catch (e) { return null; }
    }
    function setInfo(info) {
        try { localStorage.setItem(CHAVE_INFO, JSON.stringify(info)); } catch (e) {}
    }
    function logado() {
        return !!getToken();
    }
    function sair() {
        try { localStorage.removeItem(CHAVE_TOKEN); localStorage.removeItem(CHAVE_INFO); } catch (e) {}
    }

    function headersAuth(extra) {
        const h = extra || {};
        const t = getToken();
        if (t) h['Authorization'] = 'Bearer ' + t;
        return h;
    }

    // Login da loja. Retorna { ok, erro? }.
    async function login(codigo, senha) {
        try {
            const resp = await fetch(base() + '/auth/loja/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ codigo: codigo, senha: senha }),
            });
            const dados = await resp.json().catch(function () { return {}; });
            if (!resp.ok) return { ok: false, erro: dados.erro || 'Falha no login' };
            setToken(dados.token);
            setInfo(dados.loja || null);
            return { ok: true, loja: dados.loja };
        } catch (e) {
            return { ok: false, erro: 'Sem conexão com o servidor' };
        }
    }

    // Envia heartbeat (silencioso). Não lança erro.
    // Retorna a resposta do servidor ({ ok, comandos }) ou null.
    async function heartbeat(payload) {
        if (!logado()) return null;
        try {
            const resp = await fetch(base() + '/heartbeat', {
                method: 'POST',
                headers: headersAuth({ 'Content-Type': 'application/json' }),
                body: JSON.stringify(payload || {}),
            });
            return await resp.json().catch(function () { return null; });
        } catch (e) {
            // Falha silenciosa — o monitoramento apenas marcará offline.
            return null;
        }
    }

    return {
        getToken: getToken,
        getInfo: getInfo,
        logado: logado,
        sair: sair,
        headersAuth: headersAuth,
        login: login,
        heartbeat: heartbeat,
    };
})();
