const prisma = require('/app/src/prisma');
(async () => {
  const admins = await prisma.usuarioAdmin.findMany({ orderBy: { id: 'asc' } });
  admins.forEach((a) => {
    console.log(`#${a.id} | ${a.email} | ${a.nome} | papel=${a.papel} | ativo=${a.ativo}`);
  });
  await prisma.$disconnect();
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
