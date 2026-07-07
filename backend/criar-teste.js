// Cria/atualiza um admin de teste e uma loja de teste (senhas fáceis).
const prisma = require('/app/src/prisma');
const bcrypt = require('bcryptjs');

(async () => {
  const adminEmail = 'admin@teste.com';
  const adminSenha = '123456';
  const adminHash = await bcrypt.hash(adminSenha, 10);
  const admin = await prisma.usuarioAdmin.upsert({
    where: { email: adminEmail },
    update: { senhaHash: adminHash, nome: 'Admin Teste', papel: 'ADMIN', ativo: true },
    create: { email: adminEmail, senhaHash: adminHash, nome: 'Admin Teste', papel: 'ADMIN', ativo: true },
  });

  const lojaCodigo = 'LOJA-TESTE';
  const lojaSenha = '1234';
  const lojaHash = await bcrypt.hash(lojaSenha, 10);
  const loja = await prisma.loja.upsert({
    where: { codigo: lojaCodigo },
    update: { senhaHash: lojaHash, nome: 'Loja Teste', ativa: true },
    create: { codigo: lojaCodigo, nome: 'Loja Teste', senhaHash: lojaHash, ativa: true },
  });

  console.log('=== CRIADO/ATUALIZADO ===');
  console.log('ADMIN -> email:', admin.email, '| senha:', adminSenha, '| papel:', admin.papel);
  console.log('LOJA  -> codigo:', loja.codigo, '| senha:', lojaSenha, '| nome:', loja.nome);
  await prisma.$disconnect();
  process.exit(0);
})().catch(async (e) => {
  console.error('ERRO:', e.message);
  try { await prisma.$disconnect(); } catch (_) {}
  process.exit(1);
});
