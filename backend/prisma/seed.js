// =========================================================
// Seed inicial: cria a configuração global e o primeiro admin.
// Uso: node prisma/seed.js
// Variáveis opcionais: ADMIN_EMAIL, ADMIN_SENHA, ADMIN_NOME
// =========================================================
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  // 1) Configuração global (linha única id=1).
  await prisma.config.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      musicasPorPropaganda: 4,
      minutosPorPropaganda: 15,
      volumeInicial: 0.8,
      embaralharMusicas: true,
      embaralharPropagandas: false,
      funcionamento: [
        { inicio: '08:00', fim: '22:00', dias: [1, 2, 3, 4, 5] },
        { inicio: '09:00', fim: '20:00', dias: [6] },
        { inicio: '10:00', fim: '16:00', dias: [0] },
      ],
    },
  });
  console.log('✓ Configuração global garantida.');

  // 2) Usuário administrador inicial.
  const email = (process.env.ADMIN_EMAIL || 'admin@resolve.local').toLowerCase();
  const senha = process.env.ADMIN_SENHA || 'trocar@123';
  const nome = process.env.ADMIN_NOME || 'Administrador';

  const existente = await prisma.usuarioAdmin.findUnique({ where: { email } });
  if (!existente) {
    const senhaHash = await bcrypt.hash(senha, 10);
    await prisma.usuarioAdmin.create({
      data: { email, senhaHash, nome, papel: 'ADMIN' },
    });
    console.log(`✓ Admin criado: ${email}  (senha: ${senha})`);
    console.log('  >> ALTERE a senha após o primeiro acesso.');
  } else {
    console.log(`• Admin já existe: ${email}`);
  }
}

main()
  .catch((e) => {
    console.error('Erro no seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
