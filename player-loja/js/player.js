/* =========================================================
   Resolve Rádio — Lógica do Player
   ---------------------------------------------------------
   Responsabilidades:
     - Embaralhar músicas (shuffle) e manter fila de propagandas.
     - Inserir 1 propaganda a cada X músicas OU a cada Y minutos.
     - Retomar a playlist de músicas exatamente de onde parou.
     - Respeitar a GRADE DE HORÁRIOS (funcionamento + faixas por turno).
     - Sincronizar playlists com o SERVIDOR CENTRAL (manifesto remoto).
     - Não expor "avançar"/"voltar" para as lojas.
     - Tratar falhas de carregamento silenciosamente.
   ========================================================= */

(function () {
    'use strict';

    /* ---------------- Elementos da interface ---------------- */
    const el = {
        audio: new Audio(),
        audioProp: new Audio(), // 2º canal: propaganda sobreposta (locução)
        playBtn: document.getElementById('playBtn'),
        volume: document.getElementById('volume'),
        title: document.getElementById('trackTitle'),
        artist: document.getElementById('trackArtist'),
        badge: document.getElementById('trackBadge'),
        equalizer: document.getElementById('equalizer'),
        status: document.getElementById('status'),
        volPct: document.getElementById('volPct'),
        lojaNome: document.getElementById('lojaNome'),
        aoVivo: document.getElementById('aoVivo'),
        sairBtn: document.getElementById('sairBtn'),
        body: document.body,
        // Telas de login e player.
        loginTela: document.getElementById('loginTela'),
        loginForm: document.getElementById('loginForm'),
        loginCodigo: document.getElementById('loginCodigo'),
        loginSenha: document.getElementById('loginSenha'),
        loginErro: document.getElementById('loginErro'),
        loginBtn: document.getElementById('loginBtn'),
        playerTela: document.getElementById('playerTela'),
    };

    /* ---------------- Estado interno ---------------- */
    const state = {
        // Cópias de trabalho das playlists (podem ser substituídas pelo remoto).
        musicas: Array.isArray(MUSICAS) ? MUSICAS.slice() : [],
        propagandas: Array.isArray(PROPAGANDAS) ? PROPAGANDAS.slice() : [],

        filaMusicas: [],          // ordem de reprodução das músicas
        indiceMusica: 0,          // posição atual na fila de músicas
        filaPropagandas: [],      // ordem de reprodução das propagandas
        indicePropaganda: 0,      // posição atual na fila de propagandas

        musicasDesdeUltimaProp: 0,
        ultimaPropagandaEm: Date.now(),

        tocandoPropaganda: false,
        sobrepondo: false,        // propaganda tocando POR CIMA da música (ducking)?
        volumeUsuario: 0.8,       // volume "lógico" da música (ignora o duck)
        volAntesDuck: null,       // volume a restaurar após a locução
        falhasConsecutivas: 0,
        iniciado: false,          // já houve o primeiro play?
        emStandby: false,         // fora do horário de funcionamento?

        assinaturaManifesto: '',  // p/ detectar mudança no manifesto remoto
        faixaAtualTexto: '',      // título da faixa atual (para o heartbeat)
    };

    /* =========================================================
       UTILITÁRIOS
       ========================================================= */

    function embaralhar(tamanho) {
        const arr = Array.from({ length: tamanho }, (_, i) => i);
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function ordemSequencial(tamanho) {
        return Array.from({ length: tamanho }, (_, i) => i);
    }

    function resolverCaminho(arquivo, pastaBase) {
        if (!arquivo) return '';
        const ehUrlAbsoluta = /^(https?:)?\/\//i.test(arquivo) || arquivo.startsWith('/');
        return ehUrlAbsoluta ? arquivo : pastaBase + arquivo;
    }

    function definirStatus(texto) {
        if (el.status) el.status.textContent = texto;
    }

    /* =========================================================
       CONSTRUÇÃO DAS FILAS
       ========================================================= */

    function montarFilas() {
        state.filaMusicas = CONFIG.embaralharMusicas
            ? embaralhar(state.musicas.length)
            : ordemSequencial(state.musicas.length);

        state.filaPropagandas = CONFIG.embaralharPropagandas
            ? embaralhar(state.propagandas.length)
            : ordemSequencial(state.propagandas.length);

        state.indiceMusica = 0;
        state.indicePropaganda = 0;
    }

    /* =========================================================
       GRADE DE HORÁRIOS
       ========================================================= */

    // Encontra a próxima música PERMITIDA no horário atual.
    // Retorna o objeto da música ou null se nenhuma casar agora.
    function selecionarMusicaPermitida() {
        const total = state.filaMusicas.length;
        if (total === 0) return null;

        const agora = new Date();
        for (let tentativas = 0; tentativas < total; tentativas++) {
            if (state.indiceMusica >= state.filaMusicas.length) {
                montarFilas();
            }
            const idx = state.filaMusicas[state.indiceMusica];
            const musica = state.musicas[idx];

            if (Grade.faixaPermitida(musica, agora)) {
                return musica;
            }
            // Não permitida agora → pula para a próxima da fila.
            state.indiceMusica++;
        }

        // Nenhuma música casa com o horário: para não deixar a loja em
        // silêncio, toca a próxima da fila ignorando a restrição.
        if (state.indiceMusica >= state.filaMusicas.length) montarFilas();
        const idxFallback = state.filaMusicas[state.indiceMusica];
        return state.musicas[idxFallback] || null;
    }

    // Encontra a próxima propaganda PERMITIDA no horário atual.
    // Retorna o objeto da propaganda ou null (nenhuma vale agora).
    function selecionarPropagandaPermitida() {
        const total = state.filaPropagandas.length;
        if (total === 0) return null;

        const agora = new Date();
        for (let tentativas = 0; tentativas < total; tentativas++) {
            if (state.indicePropaganda >= state.filaPropagandas.length) {
                state.filaPropagandas = CONFIG.embaralharPropagandas
                    ? embaralhar(state.propagandas.length)
                    : ordemSequencial(state.propagandas.length);
                state.indicePropaganda = 0;
            }
            const idx = state.filaPropagandas[state.indicePropaganda];
            const prop = state.propagandas[idx];

            if (Grade.faixaPermitida(prop, agora)) {
                return prop;
            }
            state.indicePropaganda++;
        }
        return null; // nenhuma propaganda é válida neste horário
    }

    /* =========================================================
       DECISÃO: É HORA DE TOCAR PROPAGANDA?
       ========================================================= */

    function deveTocarPropaganda() {
        if (state.propagandas.length === 0) return false;

        const porContagem =
            CONFIG.musicasPorPropaganda > 0 &&
            state.musicasDesdeUltimaProp >= CONFIG.musicasPorPropaganda;

        const referenciaTempo = state.ultimaPropagandaEm || Date.now();
        const minutosDecorridos = (Date.now() - referenciaTempo) / 60000;

        const porTempo =
            CONFIG.minutosPorPropaganda > 0 &&
            minutosDecorridos >= CONFIG.minutosPorPropaganda;

        return porContagem || porTempo;
    }

    /* =========================================================
       REPRODUÇÃO
       ========================================================= */

    function tocarProximaMusica() {
        if (state.musicas.length === 0) {
            definirStatus('Nenhuma música cadastrada');
            return;
        }

        const musica = selecionarMusicaPermitida();
        if (!musica) {
            definirStatus('Nenhuma música disponível');
            return;
        }

        state.tocandoPropaganda = false;
        atualizarInterface(musica.titulo, musica.artista || '', false);
        carregarETocar(resolverCaminho(musica.arquivo, CONFIG.pastaMusicas));
    }

    function tocarPropaganda() {
        const prop = selecionarPropagandaPermitida();

        // Nenhuma propaganda válida neste horário → segue nas músicas.
        if (!prop) {
            state.musicasDesdeUltimaProp = 0;
            state.ultimaPropagandaEm = Date.now();
            tocarProximaMusica();
            return;
        }

        state.tocandoPropaganda = true;
        atualizarInterface(prop.titulo, 'Mensagem publicitária', true);
        carregarETocar(resolverCaminho(prop.arquivo, CONFIG.pastaPropagandas));
    }

    function carregarETocar(src) {
        el.audio.src = src;
        const promessa = el.audio.play();
        if (promessa && typeof promessa.catch === 'function') {
            promessa.catch(function (err) {
                // Autoplay bloqueado (ex.: recarregou a página sem clicar):
                // não é falha de mídia — apenas convida a apertar o play.
                if (err && err.name === 'NotAllowedError') {
                    aguardarGestoParaTocar();
                } else {
                    aoFalhar(); // erro real de carregamento → falha suave
                }
            });
        }
    }

    // O navegador exige um clique para liberar o som. A faixa já está
    // carregada e pausada; o botão Play retoma imediatamente.
    function aguardarGestoParaTocar() {
        atualizarBotaoPlay(false);
        el.artist.innerHTML = 'Pressione play para iniciar';
        definirStatus('Pronto — pressione play');
    }

    /* =========================================================
       AVANÇO AUTOMÁTICO (interno — nunca exposto às lojas)
       ========================================================= */

    function avancar() {
        // Respeita a grade: se o rádio fechou, entra em standby.
        if (!Grade.radioAberto(new Date())) {
            entrarStandby();
            return;
        }

        if (state.tocandoPropaganda) {
            // Acabou a propaganda → retoma as músicas de onde parou.
            state.indicePropaganda++;
            state.musicasDesdeUltimaProp = 0;
            state.ultimaPropagandaEm = Date.now();
            tocarProximaMusica();
            return;
        }

        // Terminou uma música → contabiliza e decide próximo passo.
        state.indiceMusica++;
        state.musicasDesdeUltimaProp++;

        // Durante uma locução sobreposta, mantém só as músicas por baixo.
        if (deveTocarPropaganda() && !state.sobrepondo) {
            tocarPropaganda();
        } else {
            tocarProximaMusica();
        }
    }

    /* =========================================================
       STANDBY (fora do horário de funcionamento)
       ========================================================= */

    function entrarStandby() {
        state.emStandby = true;
        try { el.audio.pause(); } catch (e) {}
        atualizarBotaoPlay(false);
        el.badge.textContent = 'Standby';
        el.badge.classList.remove('is-ad');
        el.title.textContent = 'Fora do horário';
        el.artist.innerHTML = 'A transmissão retorna automaticamente';
        definirStatus('Fora do horário de funcionamento');
    }

    // Chamado periodicamente: retoma sozinho quando o horário reabre.
    function verificarFuncionamento() {
        if (!state.iniciado) return;

        const aberto = Grade.radioAberto(new Date());

        if (aberto && state.emStandby) {
            state.emStandby = false;
            definirStatus('Retomando transmissão…');
            tocarProximaMusica();
        } else if (!aberto && !state.emStandby) {
            entrarStandby();
        }
    }

    /* =========================================================
       RESILIÊNCIA — trata falhas silenciosamente
       ========================================================= */

    function aoFalhar() {
        // Em standby não há reprodução ativa; ignore erros residuais.
        if (state.emStandby) return;

        state.falhasConsecutivas++;
        definirStatus('Reconectando…');

        if (state.falhasConsecutivas >= CONFIG.maxFalhasConsecutivas) {
            state.falhasConsecutivas = 0;
            montarFilas();
        }

        window.setTimeout(function () {
            if (state.tocandoPropaganda) {
                state.indicePropaganda++;
                state.tocandoPropaganda = false;
                state.musicasDesdeUltimaProp = 0;
                state.ultimaPropagandaEm = Date.now();
                tocarProximaMusica();
            } else {
                state.indiceMusica++;
                tocarProximaMusica();
            }
        }, CONFIG.delayAoFalhar);
    }

    /* =========================================================
       INTERFACE
       ========================================================= */

    function atualizarInterface(titulo, subtitulo, ehPropaganda) {
        el.title.textContent = titulo;
        el.artist.innerHTML = subtitulo ? subtitulo : '&nbsp;';
        el.badge.textContent = ehPropaganda ? 'Propaganda' : 'Música';
        el.badge.classList.toggle('is-ad', ehPropaganda);
        definirStatus('No ar');
        // Guarda o rótulo para o monitoramento (heartbeat).
        state.faixaAtualTexto = (ehPropaganda ? '[Propaganda] ' : '') + titulo;
    }

    function atualizarBotaoPlay(tocando) {
        el.body.classList.toggle('is-playing', tocando);
        el.equalizer.classList.toggle('is-active', tocando);
    }

    function atualizarBadgeVolume() {
        if (el.volPct) {
            el.volPct.textContent = Math.round((state.volumeUsuario || 0) * 100) + '%';
        }
    }

    // Transição suave de volume (fade) de um elemento de áudio.
    function fadeVolume(a, para, ms) {
        const de = a.volume;
        const passos = 16;
        const dv = (para - de) / passos;
        if (a._fadeTimer) window.clearInterval(a._fadeTimer);
        let i = 0;
        a._fadeTimer = window.setInterval(function () {
            i++;
            let v = de + dv * i;
            v = Math.max(0, Math.min(1, v));
            a.volume = v;
            if (i >= passos) {
                a.volume = Math.max(0, Math.min(1, para));
                window.clearInterval(a._fadeTimer);
                a._fadeTimer = null;
            }
        }, Math.max(20, ms / passos));
    }

    /* =========================================================
       SINCRONIZAÇÃO REMOTA (servidor central)
       ========================================================= */

    function assinaturaDe(manifesto) {
        try { return JSON.stringify(manifesto); } catch (e) { return ''; }
    }

    // Aplica um manifesto às estruturas de trabalho. Retorna true se mudou algo.
    function aplicarManifesto(manifesto, forcarRemontar) {
        if (!manifesto) return false;

        const assinatura = assinaturaDe(manifesto);
        if (!forcarRemontar && assinatura === state.assinaturaManifesto) {
            return false; // nada mudou desde a última sincronização
        }
        state.assinaturaManifesto = assinatura;

        if (manifesto.config && typeof manifesto.config === 'object') {
            Object.assign(CONFIG, manifesto.config);
        }
        if (Array.isArray(manifesto.musicas) && manifesto.musicas.length > 0) {
            state.musicas = manifesto.musicas.slice();
        }
        if (Array.isArray(manifesto.propagandas)) {
            state.propagandas = manifesto.propagandas.slice();
        }
        return true;
    }

    // Sincronização inicial (antes de montar as filas).
    async function sincronizacaoInicial() {
        if (!CONFIG.remoto || !CONFIG.remoto.ativo) return;
        definirStatus('Sincronizando…');
        try {
            const manifesto = await Remoto.carregar();
            aplicarManifesto(manifesto, true);
        } catch (e) {
            // Falha silenciosa → usa playlists locais.
        }
    }

    // Sincronização periódica: atualiza as filas SEM interromper a faixa atual.
    async function sincronizacaoPeriodica() {
        if (!CONFIG.remoto || !CONFIG.remoto.ativo) return;
        try {
            const manifesto = await Remoto.carregar();
            const mudou = aplicarManifesto(manifesto, false);
            if (mudou) {
                montarFilas(); // aplica na próxima troca de faixa
                definirStatus('Programação atualizada');
            }
        } catch (e) {
            // Ignora: mantém a programação vigente.
        }
    }

    /* =========================================================
       CONTROLES DA LOJA (apenas Play/Pause e Volume)
       ========================================================= */

    // Inicia a transmissão (primeira reprodução). Reutilizado pelo
    // autoplay após o login e pelo primeiro clique no play.
    function iniciarReproducao() {
        if (state.iniciado) return;
        state.iniciado = true;
        state.ultimaPropagandaEm = Date.now();

        if (!Grade.radioAberto(new Date())) {
            entrarStandby();
        } else {
            tocarProximaMusica();
        }
    }

    function alternarPlayPause() {
        // Primeira interação: inicia a transmissão.
        if (!state.iniciado) {
            iniciarReproducao();
            return;
        }

        // Fora do horário: não permite forçar reprodução.
        if (state.emStandby) {
            verificarFuncionamento();
            return;
        }

        if (el.audio.paused) {
            const p = el.audio.play();
            if (p && typeof p.catch === 'function') p.catch(function () {});
        } else {
            el.audio.pause();
        }
    }

    /* =========================================================
       EVENTOS
       ========================================================= */

    function registrarEventos() {
        el.playBtn.addEventListener('click', alternarPlayPause);

        // Botão "Sair": encerra a sessão da loja e volta ao login.
        if (el.sairBtn) {
            el.sairBtn.addEventListener('click', function () {
                const ok = window.confirm('Deseja realmente sair desta loja?');
                if (!ok) return;
                try { el.audio.pause(); } catch (e) {}
                try { el.audioProp.pause(); } catch (e) {}
                if (typeof ApiLoja !== 'undefined') ApiLoja.sair();
                window.location.reload();
            });
        }

        el.volume.addEventListener('input', function () {
            const v = parseFloat(el.volume.value);
            state.volumeUsuario = v;
            // Durante a locução, não mexe no duck: guarda para restaurar depois.
            if (state.sobrepondo) state.volAntesDuck = v;
            else el.audio.volume = v;
            atualizarBadgeVolume();
        });
        // Ao soltar o controle, reporta o novo volume ao monitoramento.
        el.volume.addEventListener('change', function () {
            enviarHeartbeat();
        });

        // Fim (ou falha) da propaganda sobreposta → restaura a música.
        el.audioProp.addEventListener('ended', encerrarSobreposicao);
        el.audioProp.addEventListener('error', encerrarSobreposicao);

        el.audio.addEventListener('ended', function () {
            state.falhasConsecutivas = 0;
            avancar();
        });

        el.audio.addEventListener('error', function () {
            aoFalhar();
        });

        el.audio.addEventListener('play', function () {
            atualizarBotaoPlay(true);
            state.falhasConsecutivas = 0;
            enviarHeartbeat(); // atualiza o monitoramento imediatamente
        });
        el.audio.addEventListener('pause', function () {
            atualizarBotaoPlay(false);
            enviarHeartbeat(); // reflete "parado" na hora
        });

        bloquearControlesIndevidos();
    }

    // Impede que teclas de mídia e menu de contexto burlem as restrições.
    function bloquearControlesIndevidos() {
        document.addEventListener('contextmenu', function (e) {
            e.preventDefault();
        });

        document.addEventListener('keydown', function (e) {
            const bloqueadas = [
                'ArrowRight', 'ArrowLeft', 'MediaTrackNext',
                'MediaTrackPrevious', 'PageUp', 'PageDown',
            ];
            if (bloqueadas.includes(e.key)) {
                e.preventDefault();
            }
        });

        if ('mediaSession' in navigator) {
            try {
                navigator.mediaSession.setActionHandler('nexttrack', function () {});
                navigator.mediaSession.setActionHandler('previoustrack', function () {});
                navigator.mediaSession.setActionHandler('seekto', function () {});
                navigator.mediaSession.setActionHandler('seekforward', function () {});
                navigator.mediaSession.setActionHandler('seekbackward', function () {});
            } catch (err) {
                // Navegador sem suporte: ignore com segurança.
            }
        }
    }

    /* =========================================================
       HEARTBEAT (sinal de vida para o monitoramento)
       ========================================================= */

    function enviarHeartbeat() {
        if (typeof ApiLoja === 'undefined') return;
        const tocando =
            state.iniciado && !state.emStandby && !el.audio.paused && !el.audio.ended;

        const p =         ApiLoja.heartbeat({
            tocando: tocando,
            faixaAtual: state.faixaAtualTexto || null,
            volume: Math.round((state.volumeUsuario || 0) * 100),
            versaoPlayer: (CONFIG.api && CONFIG.api.versaoPlayer) || null,
        });

        // A resposta pode trazer comandos remotos do painel admin.
        if (p && typeof p.then === 'function') {
            p.then(function (resp) {
                if (resp && resp.comandos) aplicarComandos(resp.comandos);
            });
        }
    }

    /* =========================================================
       COMANDOS REMOTOS (enviados pelo painel admin)
       ========================================================= */

    function aplicarComandos(comandos) {
        try { console.info('[RSP] comandos recebidos:', JSON.stringify(comandos)); } catch (e) {}
        // Ajuste de volume remoto (0 a 100).
        if (comandos.volume !== null && comandos.volume !== undefined) {
            const v = Math.max(0, Math.min(100, Math.round(Number(comandos.volume)))) / 100;
            state.volumeUsuario = v;
            if (el.volume) el.volume.value = String(v);
            // Se estiver com locução no ar, guarda para restaurar depois;
            // senão aplica direto na música.
            if (state.sobrepondo) state.volAntesDuck = v;
            else el.audio.volume = v;
            atualizarBadgeVolume();
        }

        // Inserir propaganda AGORA, sobreposta à música (locução por cima).
        if (comandos.propaganda && comandos.propaganda.url) {
            inserirPropagandaSobreposta(comandos.propaganda.url, comandos.propaganda.titulo);
        } else if (comandos.tocarPropaganda) {
            forcarPropagandaSobrepostaQualquer();
        }
    }

    // Abaixa a música e toca a propaganda POR CIMA; ao terminar, a música
    // volta suavemente ao volume normal (efeito de locução no rádio).
    // Se o navegador bloquear o 2º canal (autoplay) ou o arquivo falhar,
    // cai para o plano B: toca a propaganda no canal principal (garantido).
    function inserirPropagandaSobreposta(url, titulo) {
        console.info('[RSP] inserirPropaganda:', url, '| iniciado=', state.iniciado,
            '| standby=', state.emStandby, '| sobrepondo=', state.sobrepondo);
        if (state.emStandby) return;       // fora do horário: não interrompe
        if (state.sobrepondo) return;      // já há uma locução no ar
        if (!url) return;

        const src = resolverCaminho(url, CONFIG.pastaPropagandas);
        console.info('[RSP] tocando propaganda de:', src);

        // Se a transmissão ainda não começou (ex.: aba recém-aberta), não dá
        // para sobrepor: toca a propaganda direto e deixa a música seguir.
        if (!state.iniciado) {
            tocarPropagandaDireto(src, titulo);
            return;
        }

        state.sobrepondo = true;
        state.volAntesDuck = state.volumeUsuario;

        // Abaixa a música (duck) para ~18% do volume atual (mínimo audível).
        const nivelDuck = Math.max(0.08, state.volumeUsuario * 0.18);
        fadeVolume(el.audio, nivelDuck, 500);

        // Toca a propaganda em volume cheio no 2º canal.
        el.audioProp.src = src;
        el.audioProp.volume = 1.0;
        if (el.badge) { el.badge.textContent = 'Propaganda'; el.badge.classList.add('is-ad'); }
        definirStatus('Anúncio no ar');

        // Trava de segurança: se 'ended'/'error' não dispararem, libera o duck
        // depois de um tempo máximo para não travar futuras propagandas.
        agendarLiberacaoDuck();

        const p = el.audioProp.play();
        if (p && typeof p.catch === 'function') {
            p.catch(function (err) {
                console.warn('[RSP] 2o canal falhou, indo pro plano B:', err && err.name);
                // 2º canal bloqueado/arquivo inválido → plano B no canal principal.
                encerrarSobreposicao();
                tocarPropagandaDireto(src, titulo);
            });
        }
    }

    // Plano B: toca a propaganda no canal principal (interrompe a música).
    // Ao terminar, o fluxo normal ('ended' → avancar) retoma as músicas.
    function tocarPropagandaDireto(src, titulo) {
        if (state.emStandby || !src) return;
        state.tocandoPropaganda = true;
        atualizarInterface(titulo || 'Propaganda', 'Mensagem publicitária', true);
        carregarETocar(src);
    }

    // (Re)agenda a liberação automática do duck como rede de segurança.
    function agendarLiberacaoDuck() {
        if (state._duckTimer) window.clearTimeout(state._duckTimer);
        // Tempo generoso (propagandas costumam ter < 60s); só um failsafe.
        state._duckTimer = window.setTimeout(function () {
            if (state.sobrepondo) encerrarSobreposicao();
        }, 120000);
    }

    // Encerra a locução: restaura o volume da música (que continuou tocando).
    function encerrarSobreposicao() {
        if (state._duckTimer) { window.clearTimeout(state._duckTimer); state._duckTimer = null; }
        if (!state.sobrepondo) return;
        state.sobrepondo = false;
        const alvo = (state.volAntesDuck !== null && state.volAntesDuck !== undefined)
            ? state.volAntesDuck : state.volumeUsuario;
        state.volAntesDuck = null;
        fadeVolume(el.audio, alvo, 700);
        if (el.badge && !state.tocandoPropaganda) {
            el.badge.textContent = 'Música';
            el.badge.classList.remove('is-ad');
        }
        definirStatus('No ar');
    }

    // "Qualquer propaganda": puxa a lista atualizada e sobrepõe a primeira válida.
    async function forcarPropagandaSobrepostaQualquer() {
        if (!state.iniciado || state.emStandby || state.sobrepondo) return;
        try { await sincronizacaoPeriodica(); } catch (e) {}
        const prop = selecionarPropagandaPermitida();
        if (!prop) return;
        state.indicePropaganda++;
        inserirPropagandaSobreposta(resolverCaminho(prop.arquivo, CONFIG.pastaPropagandas), prop.titulo);
    }

    /* =========================================================
       LOGIN DA LOJA
       ========================================================= */

    function mostrarLogin() {
        el.loginTela.hidden = false;
        el.playerTela.hidden = true;
        el.loginCodigo.focus();

        el.loginForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            el.loginErro.hidden = true;
            el.loginBtn.disabled = true;
            el.loginBtn.textContent = 'Entrando…';

            const r = await ApiLoja.login(
                el.loginCodigo.value.trim(),
                el.loginSenha.value
            );

            if (r.ok) {
                el.loginTela.hidden = true;
                el.playerTela.hidden = false;
                iniciarPlayer();
            } else {
                el.loginErro.textContent = r.erro || 'Falha no login';
                el.loginErro.hidden = false;
                el.loginBtn.disabled = false;
                el.loginBtn.textContent = 'Entrar';
            }
        });
    }

    /* =========================================================
       INICIALIZAÇÃO DO PLAYER (após login)
       ========================================================= */

    async function iniciarPlayer() {
        el.audio.volume = CONFIG.volumeInicial;
        el.audio.preload = 'auto';
        el.volume.value = CONFIG.volumeInicial;
        state.volumeUsuario = CONFIG.volumeInicial;

        // Mostra a loja logada e o indicador de volume.
        var info = (typeof ApiLoja !== 'undefined') ? ApiLoja.getInfo() : null;
        if (el.lojaNome && info) {
            el.lojaNome.textContent = info.nome ? info.nome : info.codigo;
        }
        atualizarBadgeVolume();

        registrarEventos();

        // 1) Puxa a programação do servidor central.
        await sincronizacaoInicial();

        // 2) Monta as filas com os dados vigentes (remotos ou locais).
        montarFilas();

        // 3) Relógio de funcionamento: checa a grade a cada 30s.
        window.setInterval(verificarFuncionamento, 30000);

        // 4) Sincronização periódica com o servidor central.
        if (CONFIG.remoto && CONFIG.remoto.ativo) {
            const intervalo = Math.max(1, CONFIG.remoto.intervaloMinutos || 30) * 60000;
            window.setInterval(sincronizacaoPeriodica, intervalo);
        }

        // 5) Heartbeat de monitoramento (periódico).
        const hbSeg = (CONFIG.api && CONFIG.api.heartbeatSegundos) || 45;
        window.setInterval(enviarHeartbeat, hbSeg * 1000);

        // 6) Estado inicial da interface.
        el.title.textContent = 'Resolve Rádio';
        el.artist.innerHTML = '&nbsp;';
        definirStatus('Iniciando…');

        // 7) Início automático: o clique em "Entrar" já é um gesto do
        //    usuário, então o navegador permite tocar áudio na sequência.
        //    (O botão Play/Pause continua disponível como controle.)
        iniciarReproducao();

        // 8) Primeiro sinal de vida logo após definir o estado (o evento
        //    'play' também dispara um heartbeat assim que o áudio começa).
        enviarHeartbeat();
    }

    /* =========================================================
       BOOTSTRAP: decide entre login e player
       ========================================================= */

    function init() {
        if (typeof ApiLoja !== 'undefined' && ApiLoja.logado()) {
            el.loginTela.hidden = true;
            el.playerTela.hidden = false;
            iniciarPlayer();
        } else {
            mostrarLogin();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
