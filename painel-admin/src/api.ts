// Cliente HTTP simples para a API, com token JWT do admin.

const TOKEN_KEY = 'rsp_admin_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function limparToken() {
  localStorage.removeItem(TOKEN_KEY);
}

type Opcoes = {
  method?: string;
  body?: any;
  isFormData?: boolean;
};

export async function api<T = any>(caminho: string, opcoes: Opcoes = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let body: any = undefined;
  if (opcoes.body !== undefined) {
    if (opcoes.isFormData) {
      body = opcoes.body; // FormData: o browser define o Content-Type
    } else {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opcoes.body);
    }
  }

  const resp = await fetch(`/api${caminho}`, {
    method: opcoes.method || 'GET',
    headers,
    body,
  });

  if (resp.status === 401) {
    limparToken();
    window.location.href = '/admin/';
    throw new Error('Sessão expirada');
  }

  const texto = await resp.text();
  const dados = texto ? JSON.parse(texto) : null;

  if (!resp.ok) {
    throw new Error((dados && dados.erro) || 'Erro na requisição');
  }
  return dados as T;
}
