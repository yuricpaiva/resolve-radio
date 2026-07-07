import { useEffect, useState } from 'react';
import { api } from '../api';

type Janela = { inicio: string; fim: string; dias: number[] };
type ConfigDados = {
  musicasPorPropaganda: number;
  minutosPorPropaganda: number;
  volumeInicial: number;
  embaralharMusicas: boolean;
  embaralharPropagandas: boolean;
  funcionamento: Janela[];
};

const DIAS = [
  { n: 0, r: 'Dom' }, { n: 1, r: 'Seg' }, { n: 2, r: 'Ter' }, { n: 3, r: 'Qua' },
  { n: 4, r: 'Qui' }, { n: 5, r: 'Sex' }, { n: 6, r: 'Sáb' },
];

export default function Config() {
  const [c, setC] = useState<ConfigDados | null>(null);
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    try {
      const dados = await api<any>('/admin/config');
      setC({
        musicasPorPropaganda: dados.musicasPorPropaganda ?? 4,
        minutosPorPropaganda: dados.minutosPorPropaganda ?? 15,
        volumeInicial: dados.volumeInicial ?? 0.8,
        embaralharMusicas: dados.embaralharMusicas ?? true,
        embaralharPropagandas: dados.embaralharPropagandas ?? false,
        funcionamento: Array.isArray(dados.funcionamento) ? dados.funcionamento : [],
      });
    } catch (e: any) {
      setErro(e.message);
    }
  }

  useEffect(() => { carregar(); }, []);

  function set<K extends keyof ConfigDados>(campo: K, valor: ConfigDados[K]) {
    if (c) setC({ ...c, [campo]: valor });
  }

  function addJanela() {
    if (!c) return;
    set('funcionamento', [...c.funcionamento, { inicio: '08:00', fim: '22:00', dias: [] }]);
  }
  function alterarJanela(i: number, campo: keyof Janela, valor: any) {
    if (!c) return;
    const copia = [...c.funcionamento];
    (copia[i] as any)[campo] = valor;
    set('funcionamento', copia);
  }
  function alternarDia(i: number, dia: number) {
    if (!c) return;
    const copia = [...c.funcionamento];
    const dias = copia[i].dias.includes(dia) ? copia[i].dias.filter((d) => d !== dia) : [...copia[i].dias, dia];
    copia[i].dias = dias;
    set('funcionamento', copia);
  }
  function removerJanela(i: number) {
    if (!c) return;
    set('funcionamento', c.funcionamento.filter((_, idx) => idx !== i));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!c) return;
    setSalvando(true); setErro(''); setMsg('');
    try {
      await api('/admin/config', { method: 'PUT', body: c });
      setMsg('Configuração salva. As lojas aplicam na próxima sincronização.');
    } catch (e: any) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  }

  if (!c) return <div><h1>Configurações</h1>{erro && <div className="erro">{erro}</div>}</div>;

  return (
    <div>
      <h1>Configurações</h1>
      {erro && <div className="erro">{erro}</div>}
      {msg && <div className="card" style={{ color: 'var(--verde)' }}>{msg}</div>}

      <form onSubmit={salvar}>
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>Inserção de propaganda</h3>
          <label>Tocar 1 propaganda a cada N músicas</label>
          <input type="number" min={0} value={c.musicasPorPropaganda} onChange={(e) => set('musicasPorPropaganda', parseInt(e.target.value) || 0)} />
          <label>OU a cada N minutos (0 = desativar)</label>
          <input type="number" min={0} value={c.minutosPorPropaganda} onChange={(e) => set('minutosPorPropaganda', parseInt(e.target.value) || 0)} />
          <label>Volume inicial (0 a 1)</label>
          <input type="number" min={0} max={1} step={0.05} value={c.volumeInicial} onChange={(e) => set('volumeInicial', parseFloat(e.target.value) || 0)} />
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={c.embaralharMusicas} onChange={(e) => set('embaralharMusicas', e.target.checked)} />
            Embaralhar músicas (shuffle)
          </label>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={c.embaralharPropagandas} onChange={(e) => set('embaralharPropagandas', e.target.checked)} />
            Embaralhar propagandas
          </label>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 8 }}>Horário de funcionamento</h3>
          <p style={{ color: 'var(--texto-suave)', fontSize: '0.85rem', marginBottom: 16 }}>
            Fora dessas janelas o rádio entra em standby. Sem nenhuma janela = funciona 24h.
          </p>
          {c.funcionamento.map((j, i) => (
            <div key={i} className="card" style={{ background: 'var(--fundo)', padding: 12 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
                <div style={{ flex: 1 }}>
                  <label>Início</label>
                  <input type="time" value={j.inicio} onChange={(e) => alterarJanela(i, 'inicio', e.target.value)} style={{ marginBottom: 8 }} />
                </div>
                <div style={{ flex: 1 }}>
                  <label>Fim</label>
                  <input type="time" value={j.fim} onChange={(e) => alterarJanela(i, 'fim', e.target.value)} style={{ marginBottom: 8 }} />
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => removerJanela(i)}>Remover</button>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {DIAS.map((d) => (
                  <label key={d.n} style={{ display: 'flex', alignItems: 'center', gap: 4, margin: 0, cursor: 'pointer' }}>
                    <input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={j.dias.includes(d.n)} onChange={() => alternarDia(i, d.n)} />
                    {d.r}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <button type="button" className="btn btn-sec btn-sm" onClick={addJanela}>+ Adicionar janela</button>
        </div>

        <button className="btn" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar configurações'}</button>
      </form>
    </div>
  );
}
