// =========================================================
// Rota de programação: entrega ao player da loja o "manifesto"
// (config + músicas + propagandas), já filtrado pelo grupo da loja.
// Substitui o antigo manifest.json estático.
// =========================================================
const express = require('express');
const prisma = require('../prisma');
const { exigirLoja } = require('../auth');

const router = express.Router();

// Converte os horários do banco no formato que o player espera.
function formatarHorarios(horarios) {
  return (horarios || []).map((h) => ({
    inicio: h.inicio,
    fim: h.fim,
    dias: Array.isArray(h.dias) ? h.dias : [],
  }));
}

// GET /api/programacao  (token de loja)
router.get('/', exigirLoja, async (req, res) => {
  try {
    // Descobre o grupo da loja logada.
    const loja = await prisma.loja.findUnique({ where: { id: req.loja.id } });
    if (!loja || !loja.ativa) {
      return res.status(403).json({ erro: 'Loja inativa' });
    }
    const grupoId = loja.grupoId;

    // Faixas globais (grupoId = null) + faixas do grupo da loja.
    const filtroGrupo = grupoId
      ? { OR: [{ grupoId: null }, { grupoId }] }
      : { grupoId: null };

    const [config, musicas, propagandas] = await Promise.all([
      prisma.config.findUnique({ where: { id: 1 } }),
      prisma.musica.findMany({
        where: { ativa: true, ...filtroGrupo },
        include: { horarios: true },
        orderBy: { id: 'asc' },
      }),
      prisma.propaganda.findMany({
        where: { ativa: true, ...filtroGrupo },
        include: { horarios: true },
        orderBy: { id: 'asc' },
      }),
    ]);

    const cfg = config || {};

    return res.json({
      versao: cfg.atualizadaEm || new Date().toISOString(),
      config: {
        musicasPorPropaganda: cfg.musicasPorPropaganda ?? 4,
        minutosPorPropaganda: cfg.minutosPorPropaganda ?? 15,
        volumeInicial: cfg.volumeInicial ?? 0.8,
        embaralharMusicas: cfg.embaralharMusicas ?? true,
        embaralharPropagandas: cfg.embaralharPropagandas ?? false,
        grade: {
          ativa: true,
          funcionamento: Array.isArray(cfg.funcionamento) ? cfg.funcionamento : [],
          pularPropagandaForaDeHorario: true,
        },
        // As lojas baixam os áudios pelo próprio domínio (servidos pelo Nginx).
        pastaMusicas: '/audios/musicas/',
        pastaPropagandas: '/audios/propagandas/',
      },
      musicas: musicas.map((m) => ({
        titulo: m.titulo,
        artista: m.artista || '',
        arquivo: m.arquivo,
        horarios: formatarHorarios(m.horarios),
      })),
      propagandas: propagandas.map((p) => ({
        titulo: p.titulo,
        arquivo: p.arquivo,
        horarios: formatarHorarios(p.horarios),
      })),
    });
  } catch (e) {
    return res.status(500).json({ erro: 'Falha ao carregar programação' });
  }
});

module.exports = router;
