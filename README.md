# Biblioteca Comunitária API

API RESTful para gerenciamento do acervo de uma biblioteca comunitária, construída como Desafio Prático da disciplina de Desenvolvimento de Sistemas Web (UniSENAI — Prof. Alexandre Bendlin).

Persistência relacional síncrona com **better-sqlite3**, validação e sanitização rigorosas dos dados de entrada, e proteção total contra SQL Injection via Prepared Statements.

## Stack

- Node.js + TypeScript (ESM)
- Express 5
- SQLite via `better-sqlite3` (sem ORM, SQL puro)
- Execução em dev via `tsx`

## Entidade: Livro

Tabela `livros`, criada automaticamente (`CREATE TABLE IF NOT EXISTS`) na primeira execução do servidor:

| Campo      | Tipo    | Regra                                                              |
|------------|---------|---------------------------------------------------------------------|
| `id`       | INTEGER | Chave primária, autoincremento                                     |
| `titulo`   | TEXT    | Obrigatório, sanitizado com `.trim()`, mínimo 4 caracteres          |
| `autor`    | TEXT    | Obrigatório, sanitizado com `.trim()`, mínimo 4 caracteres          |
| `categoria`| TEXT    | Obrigatório (ex.: ficção, terror, técnico)                         |
| `status`   | TEXT    | `disponível` ou `emprestado`. Se um valor inválido for enviado, cai automaticamente para `disponível` |

## Como rodar (GitHub Codespaces)

Este projeto foi desenvolvido para rodar dentro de um **GitHub Codespaces**, não localmente:

1. No repositório, clique em **Code → Codespaces → Create codespace on main** (cada integrante da dupla abre o seu próprio Codespace)
2. No terminal do Codespaces:
   ```bash
   npm install
   npm run dev
   ```
3. O Codespaces detecta a porta `3000` automaticamente e a encaminha (aba **Ports**, no painel inferior do VS Code). O servidor fica acessível em `http://localhost:3000` de dentro do próprio Codespace — não precisa abrir a URL pública gerada.

O banco `biblioteca.db` é criado na raiz do projeto na primeira execução. Ele é **local a cada Codespace** (ignorado pelo Git via `.gitignore`) — por isso cada integrante tem seus próprios dados de teste, sem conflito ao dar `git pull`.

Se preferir rodar localmente fora do Codespaces, os mesmos comandos (`npm install` / `npm run dev`) funcionam normalmente, desde que tenha Node.js instalado.

## Endpoints

| Método | Rota                    | Descrição                                                        |
|--------|--------------------------|--------------------------------------------------------------------|
| GET    | `/api/health`            | Health check da API                                                |
| POST   | `/api/livros`             | Cria um livro. Retorna `201` com o objeto criado                  |
| GET    | `/api/livros`             | Lista todos os livros. Aceita `?search=texto` (busca em título/autor via `LIKE`, com prepared statement) |
| GET    | `/api/livros/:id`         | Busca um livro por id. `404` se não existir                       |
| PUT    | `/api/livros/:id`         | Atualização total. Exige todos os campos válidos. `400` se o id não for numérico, `404` se não existir |
| PATCH  | `/api/livros/:id`         | Atualização parcial (só os campos enviados). Usa `db.transaction`. `404` se não existir |
| DELETE | `/api/livros/:id`         | Remove o livro. `404` se não existir                               |

## Como testar

Não é usado Postman nem navegador — os testes ficam no arquivo [`request.http`](./request.http) na raiz do projeto, pensado para a extensão **REST Client**, que também funciona dentro do VS Code Web do Codespaces:

1. Na aba **Extensions** do Codespaces, instale **REST Client** (`humao.rest-client`) — só precisa fazer isso uma vez por Codespace
2. Rode o servidor no terminal (`npm run dev`) e deixe-o ativo
3. Abra `request.http` e clique em **Send Request** acima de cada bloco separado por `###` (a requisição roda contra `http://localhost:3000`, que o próprio Codespaces resolve internamente)

O arquivo cobre:

- **Cenários de sucesso**: criação, listagem, busca por texto, busca por id, atualização total (PUT), atualização parcial (PATCH) e exclusão
- **Cenários de erro**: título/autor em branco ou curtos, categoria ausente, corpo vazio, id inexistente (`404`), id não numérico (`400`)
- **Teste de segurança**: uma tentativa de SQL Injection via `?search=`, demonstrando que a API responde de forma segura (sem vazar dados de outras tabelas) graças aos Prepared Statements
