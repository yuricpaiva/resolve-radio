// =========================================================
// Resolve Rádio — Servidor da API (Express)
// =========================================================
require('dotenv').config();
const express = require('express');
const cors = require('cors');

const rotasAuth = require('./rotas/auth');
const rotasProgramacao = require('./rotas/programacao');
const rotasHeartbeat = require('./rotas/heartbeat');
const rotasAdmin = require('./rotas/admin');

const app = express();
const PORTA = parseInt(process.env.PORT, 10) || 3000;

// Atrás do Traefik/Nginx: confia no proxy para obter IP real.
app.set('trust proxy', true);

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Healthcheck simples.
app.get('/api/saude', (req, res) => res.json({ ok: true, servico: 'resolve-radio-api' }));

// Rotas.
app.use('/api/auth', rotasAuth);
app.use('/api/programacao', rotasProgramacao);
app.use('/api/heartbeat', rotasHeartbeat);
app.use('/api/admin', rotasAdmin);

// 404 para rotas de API desconhecidas.
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada' }));

// Tratador de erros (inclui erros do multer).
app.use((err, req, res, next) => {
  const status = err.status || 400;
  res.status(status).json({ erro: err.message || 'Erro inesperado' });
});

app.listen(PORTA, () => {
  console.log(`[resolve-radio-api] ouvindo na porta ${PORTA}`);
});
