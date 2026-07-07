/* =========================================================
   Resolve Rádio — Configuração central
   ---------------------------------------------------------
   Este é o ÚNICO arquivo que o setor de programação/marketing
   precisa ajustar para mudar o comportamento do rádio.
   ========================================================= */

const CONFIG = {
    /* ---- Regra de inserção de propaganda ---- */

    // Toca 1 propaganda a cada N músicas reproduzidas.
    musicasPorPropaganda: 4,

    // OU toca 1 propaganda a cada N minutos (o que ocorrer primeiro).
    // Defina como 0 para desativar a regra por tempo.
    minutosPorPropaganda: 15,

    /* ---- Comportamento de áudio ---- */

    // Volume inicial ao abrir o player (0.0 a 1.0).
    volumeInicial: 0.8,

    // Embaralhar músicas (shuffle) para não repetir a ordem nas lojas.
    embaralharMusicas: true,

    // As propagandas seguem em ordem (fila) para garantir rotação justa
    // de todos os anúncios. Defina true para embaralhar também.
    embaralharPropagandas: false,

    /* ---- Resiliência ---- */

    // Tempo (ms) de espera antes de tentar a próxima faixa após uma falha.
    delayAoFalhar: 1200,

    // Número máximo de falhas consecutivas antes de reiniciar a fila.
    // Evita loop infinito caso muitos arquivos estejam quebrados.
    maxFalhasConsecutivas: 10,

    /* ---- Pastas base dos áudios (caminho relativo ao index.html) ---- */
    pastaMusicas: 'assets/musicas/',
    pastaPropagandas: 'assets/propagandas/',

    /* =====================================================
       GRADE DE HORÁRIOS
       -----------------------------------------------------
       Controla QUANDO o rádio toca e permite restringir
       faixas (músicas/propagandas) a determinados turnos.

       Cada "janela" tem o formato:
         { inicio: 'HH:MM', fim: 'HH:MM', dias: [0-6] }
       - dias: 0=domingo, 1=segunda ... 6=sábado.
       - Se "dias" for omitido, vale para todos os dias.
       - Janelas podem cruzar a meia-noite (ex.: 22:00 → 02:00).
       ===================================================== */
    grade: {
        // Liga/desliga toda a lógica de horários.
        ativa: true,

        // Horário de FUNCIONAMENTO do rádio. Fora dessas janelas o
        // player entra em standby (silêncio) e retoma sozinho ao abrir.
        // Deixe o array vazio [] para funcionar 24h por dia.
        funcionamento: [
            { inicio: '08:00', fim: '22:00', dias: [1, 2, 3, 4, 5] }, // seg a sex
            { inicio: '09:00', fim: '20:00', dias: [6] },              // sábado
            { inicio: '10:00', fim: '16:00', dias: [0] },              // domingo
        ],

        // O que fazer quando NENHUMA propaganda é permitida no horário atual:
        // true  = pula a propaganda e segue nas músicas (recomendado).
        // false = espera (não aplicável a músicas).
        pularPropagandaForaDeHorario: true,
    },

    /* =====================================================
       ATUALIZAÇÃO REMOTA (servidor central)
       -----------------------------------------------------
       Permite gerenciar todas as lojas a partir de um único
       servidor central. Cada loja busca
       o "manifesto" periodicamente e se atualiza sozinha.

       Estrutura esperada do manifesto (JSON):
         {
           "versao": "2024-06-01T10:00",   // opcional, p/ log
           "config":      { ...overrides opcionais do CONFIG... },
           "musicas":     [ { titulo, artista, arquivo, horarios? } ],
           "propagandas": [ { titulo, arquivo, horarios? } ]
         }
       Campos ausentes no manifesto mantêm os valores locais.
       ===================================================== */
    remoto: {
        // Em produção, a programação vem do servidor central (API).
        // Se false, usa musicas/propagandas locais de js/playlist.js (fallback/testes).
        ativo: true,

        // Endpoint da programação (servido pelo backend, mesmo domínio).
        url: '/api/programacao',

        // De quanto em quanto tempo (minutos) rechecar a programação.
        intervaloMinutos: 30,

        // Se a rede cair, usar a última programação salva localmente.
        usarCacheOffline: true,
    },

    /* =====================================================
       API / LOGIN / MONITORAMENTO
       ===================================================== */
    api: {
        // Base da API (mesmo domínio, atrás do Nginx/Traefik).
        base: '/api',

        // Intervalo do "sinal de vida" (heartbeat) enviado ao servidor.
        // Baixo para o monitoramento reagir quase em tempo real.
        heartbeatSegundos: 10,

        // Versão do player informada no monitoramento.
        versaoPlayer: '2.3.0',
    },
};
