import { useEffect, useState } from 'react';
import { api } from '../api';

type Grupo = { id: number; nome: string };
type Horario = { inicio: string; fim: string; dias: number[] };
type Propaganda = {
  id: number;
  titulo: string;
  arquivo: string;
  ativa: boolean;
  grupo: Grupo | null;
  horarios: Horario[];
};

const DIAS = [
  { n: 0, r: 'Dom' }, { n: 1, r: 'Seg' }, { n: 2, r: 'Ter' }, { n: 3, r: 'Qua' },
  { n: 4, r: 'Qui' }, { n: 5, r: 'Sex' }, { n: 6, r: 'Sáb' },
];

export default function Propagandas() {
  const [itens, setItens] = useState<Propaganda[]>([]);
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [titulo, setTitulo] = useState('');
  const [grupoId, setGrupoId] = useState('');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [horarios, setHorarios] = useState<Horario[]>([]);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    try {
      const [p, g] = await Promise.all([api<Propaganda[]>('/admin/propagandas'), api<Grupo[]>('/admin/grupos')]);
      setItens(p);
      setGrupos(g);
    } catch (e: any) {
      setErro(e.message);
    }
  }

  useEffect(() => { carregar(); }, []);

  function addHorario() {
    setHorarios([...horarios, { inicio: '08:00', fim: '18:00', dias: [] }]);
  }
  function alterarHorario(i: number, campo: keyof Horario, valor: any) {
    const copia = [...horarios];
    (copia[i] as any)[campo] = valor;
    setHorarios(copia);
  }
  function alternarDia(i: number, dia: number) {
    const copia = [...horarios];
    const dias = copia[i].dias.includes(dia) ? copia[i].dias.filter((d) => d !== dia) : [...copia[i].dias, dia];
    copia[i].dias = dias;
    setHorarios(copia);
  }
  function removerHorario(i: number) {
    setHorarios(horarios.filter((_, idx) => idx !== i));
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    if (!arquivo) { setErro('Selecione um arquivo de áudio.'); return; }
    setSalvando(true);
    try {
      const fd = new FormData();
      fd.append('titulo', titulo);
      if (grupoId) fd.append('grupoId', grupoId);
      fd.append('horarios', JSON.stringify(horarios));
      fd.append('audio', arquivo);
      await api('/admin/propagandas', { method: 'POST', body: fd, isFormData: true });
      setTitulo(''); setGrupoId(''); setArquivo(null); setHorarios([]);
      (document.getElementById('arq-prop') as HTMLInputElement).value = '';
      carregar();
    } catch (e: any) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function excluir(id: number) {
    if (!confirm('Excluir esta propaganda?')) return;
    await api(`/admin/propagandas/${id}`, { method: 'DELETE' });
    carregar();
  }
  async function alternarAtiva(p: Propaganda) {
    await api(`/admin/propagandas/${p.id}`, { method: 'PUT', body: { ativa: !p.ativa } });
    carregar();
  }

  function resumoHorarios(hs: Horario[]) {
    if (!hs || hs.length === 0) return 'Qualquer horário';
    return hs.map((h) => {
      const d = h.dias.length ? h.dias.map((n) => DIAS[n].r).join(',') : 'todos';
      return `${h.inicio}-${h.fim} (${d})`;
    }).join(' · ');
  }

  return (
    <div>
      <h1>Propagandas</h1>
      {erro && <div className="erro">{erro}</div>}

      <div className="card">
        <h3 style={{ marginBottom: 16 }}>Nova propaganda</h3>
        <form onSubmit={enviar}>
          <label>Título</label>
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
          <label>Grupo (opcional — vazio = todas as lojas)</label>
          <select value={grupoId} onChange={(e) => setGrupoId(e.target.value)}>
            <option value="">Todas as lojas</option>
            {grupos.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
          </select>

          <label>Grade de horários (opcional — vazio = toca em qualquer horário)</label>
          {horarios.map((h, i) => (
            <div key={i} className="card" style={{ background: 'var(--fundo)', padding: 12 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
                <div style={{ flex: 1 }}>
                  <label>Início</label>
                  <input type="time" value={h.inicio} onChange={(e) => alterarHorario(i, 'inicio', e.target.value)} style={{ marginBottom: 8 }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label>Fim</label>
                  <input type="time" value={h.fim} onChange={(e) => alterarHorario(i, 'fim', e.target.value)} style={{ marginBottom: 8 }} />
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => removerHorario(i)}>Remover</button>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {DIAS.map((d) => (
                  <label key={d.n} style={{ display: 'flex', alignItems: 'center', gap: 4, margin: 0, cursor: 'pointer' }}>
                    <input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={h.dias.includes(d.n)} onChange={() => alternarDia(i, d.n)} />
                    {d.r}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <button type="button" className="btn btn-sec btn-sm" onClick={addHorario} style={{ marginBottom: 16 }}>+ Adicionar janela de horário</button>

          <label>Arquivo de áudio (.mp3)</label>
          <input id="arq-prop" type="file" accept="audio/*" onChange={(e) => setArquivo(e.target.files?.[0] || null)} />
          <button className="btn" disabled={salvando}>{salvando ? 'Enviando…' : 'Adicionar propaganda'}</button>
        </form>
      </div>

      <div className="card">
        <table>
          <thead>
            <tr><th>Título</th><th>Grupo</th><th>Horários</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {itens.map((p) => (
              <tr key={p.id}>
                <td>{p.titulo}</td>
                <td>{p.grupo?.nome || 'Todas'}</td>
                <td style={{ fontSize: '0.8rem' }}>{resumoHorarios(p.horarios)}</td>
                <td><span className={`tag ${p.ativa ? 'verde' : 'vermelho'}`}>{p.ativa ? 'Ativa' : 'Inativa'}</span></td>
                <td>
                  <div className="linha-acoes">
                    <button className="btn btn-sec btn-sm" onClick={() => alternarAtiva(p)}>{p.ativa ? 'Desativar' : 'Ativar'}</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => excluir(p.id)}>Excluir</button>
                  </div>
                </td>
              </tr>
            ))}
            {itens.length === 0 && <tr><td colSpan={5} style={{ color: 'var(--texto-suave)' }}>Nenhuma propaganda cadastrada.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
