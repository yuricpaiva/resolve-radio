import { useEffect, useState } from 'react';
import { api } from '../api';

type Grupo = { id: number; nome: string; _count?: { lojas: number } };
type Loja = {
  id: number;
  codigo: string;
  nome: string;
  ativa: boolean;
  grupo: Grupo | null;
};

export default function Lojas() {
  const [lojas, setLojas] = useState<Loja[]>([]);
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [erro, setErro] = useState('');

  // form loja
  const [codigo, setCodigo] = useState('');
  const [nome, setNome] = useState('');
  const [senha, setSenha] = useState('');
  const [grupoId, setGrupoId] = useState('');

  // form grupo
  const [nomeGrupo, setNomeGrupo] = useState('');

  async function carregar() {
    try {
      const [l, g] = await Promise.all([api<Loja[]>('/admin/lojas'), api<Grupo[]>('/admin/grupos')]);
      setLojas(l);
      setGrupos(g);
    } catch (e: any) {
      setErro(e.message);
    }
  }

  useEffect(() => { carregar(); }, []);

  async function criarLoja(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    try {
      await api('/admin/lojas', { method: 'POST', body: { codigo, nome, senha, grupoId: grupoId || undefined } });
      setCodigo(''); setNome(''); setSenha(''); setGrupoId('');
      carregar();
    } catch (e: any) {
      setErro(e.message);
    }
  }

  async function criarGrupo(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    try {
      await api('/admin/grupos', { method: 'POST', body: { nome: nomeGrupo } });
      setNomeGrupo('');
      carregar();
    } catch (e: any) {
      setErro(e.message);
    }
  }

  async function alternarAtiva(l: Loja) {
    await api(`/admin/lojas/${l.id}`, { method: 'PUT', body: { ativa: !l.ativa } });
    carregar();
  }

  async function resetarSenha(l: Loja) {
    const nova = prompt(`Nova senha para ${l.codigo}:`);
    if (!nova) return;
    await api(`/admin/lojas/${l.id}`, { method: 'PUT', body: { senha: nova } });
    alert('Senha atualizada.');
  }

  async function excluir(l: Loja) {
    if (!confirm(`Excluir a loja ${l.codigo}?`)) return;
    await api(`/admin/lojas/${l.id}`, { method: 'DELETE' });
    carregar();
  }

  return (
    <div>
      <h1>Lojas</h1>
      {erro && <div className="erro">{erro}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20 }}>
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>Nova loja</h3>
          <form onSubmit={criarLoja}>
            <label>Código (ex.: LOJA-001)</label>
            <input value={codigo} onChange={(e) => setCodigo(e.target.value)} required />
            <label>Nome</label>
            <input value={nome} onChange={(e) => setNome(e.target.value)} required />
            <label>Senha inicial</label>
            <input value={senha} onChange={(e) => setSenha(e.target.value)} required />
            <label>Grupo (opcional)</label>
            <select value={grupoId} onChange={(e) => setGrupoId(e.target.value)}>
              <option value="">Sem grupo</option>
              {grupos.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
            </select>
            <button className="btn">Cadastrar loja</button>
          </form>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>Novo grupo</h3>
          <form onSubmit={criarGrupo}>
            <label>Nome do grupo</label>
            <input value={nomeGrupo} onChange={(e) => setNomeGrupo(e.target.value)} required />
            <button className="btn btn-sec">Criar grupo</button>
          </form>
          <div style={{ marginTop: 16 }}>
            {grupos.map((g) => (
              <div key={g.id} style={{ fontSize: '0.85rem', padding: '4px 0', color: 'var(--texto-suave)' }}>
                {g.nome} ({g._count?.lojas ?? 0} lojas)
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <table>
          <thead>
            <tr><th>Código</th><th>Nome</th><th>Grupo</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {lojas.map((l) => (
              <tr key={l.id}>
                <td><strong>{l.codigo}</strong></td>
                <td>{l.nome}</td>
                <td>{l.grupo?.nome || '—'}</td>
                <td><span className={`tag ${l.ativa ? 'verde' : 'vermelho'}`}>{l.ativa ? 'Ativa' : 'Inativa'}</span></td>
                <td>
                  <div className="linha-acoes">
                    <button className="btn btn-sec btn-sm" onClick={() => alternarAtiva(l)}>{l.ativa ? 'Desativar' : 'Ativar'}</button>
                    <button className="btn btn-sec btn-sm" onClick={() => resetarSenha(l)}>Senha</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => excluir(l)}>Excluir</button>
                  </div>
                </td>
              </tr>
            ))}
            {lojas.length === 0 && <tr><td colSpan={5} style={{ color: 'var(--texto-suave)' }}>Nenhuma loja cadastrada.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
