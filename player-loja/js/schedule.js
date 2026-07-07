/* =========================================================
   Resolve Rádio — Grade de horários (utilitários)
   ---------------------------------------------------------
   Funções puras que decidem, a partir da hora atual:
     - Se o rádio está dentro do horário de funcionamento.
     - Se uma faixa específica pode tocar agora (por janela/dias).

   Uma "janela" tem o formato:
     { inicio: 'HH:MM', fim: 'HH:MM', dias: [0..6] }
   ========================================================= */

const Grade = (function () {
    'use strict';

    // Converte 'HH:MM' em minutos desde a meia-noite. Retorna -1 se inválido.
    function paraMinutos(hhmm) {
        if (typeof hhmm !== 'string') return -1;
        const partes = hhmm.split(':');
        if (partes.length !== 2) return -1;
        const h = parseInt(partes[0], 10);
        const m = parseInt(partes[1], 10);
        if (isNaN(h) || isNaN(m)) return -1;
        return h * 60 + m;
    }

    // Verifica se "agoraMin" está dentro do intervalo [inicio, fim).
    // Suporta intervalos que cruzam a meia-noite (ex.: 22:00 → 02:00).
    function dentroDoIntervalo(agoraMin, inicioMin, fimMin) {
        if (inicioMin < 0 || fimMin < 0) return true;   // janela malformada: não bloqueia
        if (inicioMin === fimMin) return true;           // 24 horas
        if (inicioMin < fimMin) {
            return agoraMin >= inicioMin && agoraMin < fimMin;
        }
        // Cruza a meia-noite.
        return agoraMin >= inicioMin || agoraMin < fimMin;
    }

    // Uma janela permite o momento "agora"? (checa dias da semana e horário)
    function janelaPermite(janela, agora) {
        if (!janela) return false;

        // Filtro por dia da semana (0=domingo ... 6=sábado).
        if (Array.isArray(janela.dias) && janela.dias.length > 0) {
            if (!janela.dias.includes(agora.getDay())) return false;
        }

        const agoraMin = agora.getHours() * 60 + agora.getMinutes();
        return dentroDoIntervalo(agoraMin, paraMinutos(janela.inicio), paraMinutos(janela.fim));
    }

    // O rádio está aberto (dentro do horário de funcionamento)?
    function radioAberto(agora) {
        if (!CONFIG.grade || !CONFIG.grade.ativa) return true;

        const janelas = CONFIG.grade.funcionamento;
        // Sem janelas definidas → funciona 24h.
        if (!Array.isArray(janelas) || janelas.length === 0) return true;

        return janelas.some(function (j) { return janelaPermite(j, agora); });
    }

    // Uma faixa (música ou propaganda) pode tocar agora?
    // - Sem "horarios" definidos → toca sempre.
    // - Com "horarios" → precisa casar com ao menos uma janela.
    function faixaPermitida(faixa, agora) {
        if (!CONFIG.grade || !CONFIG.grade.ativa) return true;
        if (!faixa || !Array.isArray(faixa.horarios) || faixa.horarios.length === 0) {
            return true;
        }
        return faixa.horarios.some(function (j) { return janelaPermite(j, agora); });
    }

    return {
        radioAberto: radioAberto,
        faixaPermitida: faixaPermitida,
        janelaPermite: janelaPermite,
    };
})();
