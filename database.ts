import Database from "better-sqlite3";
import path from "path";

// Como o script está na raiz, criamos o banco diretamente nela
const dbPath = path.resolve(import.meta.dirname, "biblioteca.db");

// Conecta ao banco (se o arquivo biblioteca.db não existir, ele será criado na hora)
const db = new Database(dbPath);

// Configura o banco para operação síncrona otimizada (Modo WAL)
db.pragma("journal_mode = WAL");

/**
 * Cria a estrutura inicial da tabela de livros, caso ainda não exista.
 */
export function inicializarBanco(): void {
    const query = `
        CREATE TABLE IF NOT EXISTS livros (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            titulo TEXT NOT NULL,
            autor TEXT NOT NULL,
            categoria TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'disponível'
        );
    `;

    // Executa a criação da tabela de forma segura
    db.exec(query);
    console.log("Banco de dados inicializado e tabela 'livros' pronta para uso!");
}

// Exporta a instância do banco para ser usada no arquivo server.ts (GET, POST, etc)
export default db;
