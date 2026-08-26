import express from "express";
import db, { inicializarBanco } from "./database.js";

const app = express();
const PORT = 3000;

// Middleware para ler o corpo das requisições em formato JSON
app.use(express.json());

// Inicializa o banco de dados e garante a tabela 'livros' antes das rotas
inicializarBanco();

// Valores aceitos para o status de um livro
const STATUS_VALIDOS = ["disponível", "emprestado"];

// Rota principal de FALLBACK
app.get("/", (req, res) => {
    res.json({ sistema: "Biblioteca Comunitária API", turma: "ADS-2025" });
});

// Rota de integridade do sistema (Health Check)
app.get("/api/health", (req, res) => {
    res.json({ status: "ok", message: "API da Biblioteca Comunitária ativa!" });
});

// Listar livros (Read Geral / Read Filtrado por busca)
app.get("/api/livros", (req, res) => {
    const { search } = req.query;
    try {
        if (search) {
            // Prepared Statement: os '?' protegem contra Injeção de SQL.
            const sql = "SELECT * FROM livros WHERE titulo LIKE ? OR autor LIKE ?";
            const termoBusca = `%${search}%`;
            const livros = db.prepare(sql).all(termoBusca, termoBusca);
            return res.json(livros);
        }

        const livros = db.prepare("SELECT * FROM livros").all();
        return res.json(livros);
    } catch (erro) {
        return res.status(500).json({ error: erro instanceof Error ? erro.message : "Erro desconhecido" });
    }
});

// Buscar um único livro por ID
app.get("/api/livros/:id", (req, res) => {
    const id = parseInt(req.params.id, 10);

    if (isNaN(id)) {
        return res.status(400).json({ error: "ID inválido." });
    }

    try {
        const livro = db.prepare("SELECT * FROM livros WHERE id = ?").get(id);
        if (!livro) {
            return res.status(404).json({ error: "Livro não encontrado." });
        }
        return res.json(livro);
    } catch (erro) {
        return res.status(500).json({ error: erro instanceof Error ? erro.message : "Erro desconhecido" });
    }
});

// Cadastrar novo livro (Create)
app.post("/api/livros", (req, res) => {
    const { titulo, autor, categoria, status } = req.body ?? {};

    // 1. Sanitização (.trim()) e validação de tamanho mínimo do título e do autor
    if (typeof titulo !== "string" || titulo.trim().length < 4) {
        return res.status(400).json({
            error: "O título do livro é obrigatório e deve conter pelo menos 4 caracteres válidos."
        });
    }
    if (typeof autor !== "string" || autor.trim().length < 4) {
        return res.status(400).json({
            error: "O autor do livro é obrigatório e deve conter pelo menos 4 caracteres válidos."
        });
    }

    // 2. Validação da categoria (campo obrigatório)
    if (typeof categoria !== "string" || categoria.trim().length === 0) {
        return res.status(400).json({ error: "A categoria do livro é obrigatória." });
    }

    // 3. Regra de negócio: status inválido ou ausente cai no padrão "disponível"
    const statusValido = STATUS_VALIDOS.includes(status) ? status : "disponível";

    try {
        const sql = "INSERT INTO livros (titulo, autor, categoria, status) VALUES (?, ?, ?, ?)";
        const resultado = db.prepare(sql).run(titulo.trim(), autor.trim(), categoria.trim(), statusValido);

        // Retorna o objeto recém-criado usando o ID gerado (lastInsertRowid)
        const novoLivro = db.prepare("SELECT * FROM livros WHERE id = ?").get(resultado.lastInsertRowid);
        return res.status(201).json(novoLivro);
    } catch (erro) {
        return res.status(500).json({ error: "Erro ao processar persistência do livro." });
    }
});

// Atualização total de um livro (Update - PUT)
app.put("/api/livros/:id", (req, res) => {
    const idParaAtualizar = parseInt(req.params.id, 10);

    // 1. Validação do ID numérico recebido na URL
    if (isNaN(idParaAtualizar)) {
        return res.status(400).json({ error: "ID inválido." });
    }

    const { titulo, autor, categoria, status } = req.body ?? {};

    // 2. Validação rígida de título e autor (mínimo 4 caracteres)
    if (typeof titulo !== "string" || titulo.trim().length < 4) {
        return res.status(400).json({
            error: "O título do livro é obrigatório e deve conter pelo menos 4 caracteres válidos."
        });
    }
    if (typeof autor !== "string" || autor.trim().length < 4) {
        return res.status(400).json({
            error: "O autor do livro é obrigatório e deve conter pelo menos 4 caracteres válidos."
        });
    }

    // 3. Validação da categoria (campo obrigatório)
    if (typeof categoria !== "string" || categoria.trim().length === 0) {
        return res.status(400).json({ error: "A categoria do livro é obrigatória." });
    }

    // 4. Regra de negócio: status inválido cai no padrão "disponível"
    const statusValido = STATUS_VALIDOS.includes(status) ? status : "disponível";

    try {
        // 5. Execução do UPDATE utilizando Prepared Statement (?) para segurança
        const sql = "UPDATE livros SET titulo = ?, autor = ?, categoria = ?, status = ? WHERE id = ?";
        const resultado = db
            .prepare(sql)
            .run(titulo.trim(), autor.trim(), categoria.trim(), statusValido, idParaAtualizar);

        // 6. Verifica se alguma linha foi de fato modificada no banco
        if (resultado.changes === 0) {
            return res.status(404).json({ error: "Livro não encontrado para atualização." });
        }

        // 7. Busca o livro recém-atualizado para retornar no corpo da resposta
        const livroAtualizado = db.prepare("SELECT * FROM livros WHERE id = ?").get(idParaAtualizar);
        return res.status(200).json(livroAtualizado);
    } catch (erro) {
        return res.status(500).json({ error: "Erro ao processar a atualização no banco de dados." });
    }
});

// Atualização parcial de um livro (Update - PATCH)
app.patch("/api/livros/:id", (req, res) => {
    const idParaAtualizar = parseInt(req.params.id, 10);

    if (isNaN(idParaAtualizar)) {
        return res.status(400).json({ error: "ID inválido." });
    }

    if (!req.body || Object.keys(req.body).length === 0) {
        return res.status(400).json({ error: "Nenhum campo fornecido para atualização." });
    }

    const { titulo, autor, categoria, status } = req.body;

    try {
        // Transação garante consistência entre a leitura e a atualização condicional dos campos
        const fluxoAtualizacao = db.transaction(() => {
            const livroExistente = db.prepare("SELECT * FROM livros WHERE id = ?").get(idParaAtualizar) as any;
            if (!livroExistente) return null;

            const camposParaAtualizar: string[] = [];
            const valoresParaAtualizar: any[] = [];

            // Validação condicional: título (se enviado)
            if (titulo !== undefined) {
                if (typeof titulo !== "string" || titulo.trim().length < 4) {
                    throw new Error("O título do livro deve conter pelo menos 4 caracteres válidos.");
                }
                camposParaAtualizar.push("titulo = ?");
                valoresParaAtualizar.push(titulo.trim());
            }

            // Validação condicional: autor (se enviado)
            if (autor !== undefined) {
                if (typeof autor !== "string" || autor.trim().length < 4) {
                    throw new Error("O autor do livro deve conter pelo menos 4 caracteres válidos.");
                }
                camposParaAtualizar.push("autor = ?");
                valoresParaAtualizar.push(autor.trim());
            }

            // Validação condicional: categoria (se enviada)
            if (categoria !== undefined) {
                if (typeof categoria !== "string" || categoria.trim().length === 0) {
                    throw new Error("A categoria do livro não pode ser vazia.");
                }
                camposParaAtualizar.push("categoria = ?");
                valoresParaAtualizar.push(categoria.trim());
            }

            // Status (se enviado): regra de negócio faz fallback para "disponível" quando inválido
            if (status !== undefined) {
                const statusValido = STATUS_VALIDOS.includes(status) ? status : "disponível";
                camposParaAtualizar.push("status = ?");
                valoresParaAtualizar.push(statusValido);
            }

            if (camposParaAtualizar.length === 0) return livroExistente;

            // Montagem segura da query dinâmica com Prepared Statements
            const sql = `UPDATE livros SET ${camposParaAtualizar.join(", ")} WHERE id = ?`;
            valoresParaAtualizar.push(idParaAtualizar);

            db.prepare(sql).run(...valoresParaAtualizar);
            return db.prepare("SELECT * FROM livros WHERE id = ?").get(idParaAtualizar);
        });

        const resultado = fluxoAtualizacao();

        if (!resultado) {
            return res.status(404).json({ error: "Livro não encontrado para atualização parcial." });
        }

        return res.status(200).json(resultado);
    } catch (erro) {
        if (
            erro instanceof Error &&
            (erro.message.includes("inválid") || erro.message.includes("caracteres") || erro.message.includes("vazia"))
        ) {
            return res.status(400).json({ error: erro.message });
        }
        return res.status(500).json({ error: "Erro ao processar a atualização parcial no banco." });
    }
});

// Excluir um livro (Delete)
app.delete("/api/livros/:id", (req, res) => {
    const idParaExcluir = parseInt(req.params.id, 10);

    if (isNaN(idParaExcluir)) {
        return res.status(400).json({ error: "ID inválido." });
    }

    try {
        const sql = "DELETE FROM livros WHERE id = ?";
        const resultado = db.prepare(sql).run(idParaExcluir);

        // No SQLite, o sucesso é medido pelo número de linhas afetadas (changes)
        if (resultado.changes === 0) {
            return res.status(404).json({ error: "Livro não encontrado para exclusão." });
        }

        return res.json({ message: "Livro excluído do banco SQLite com sucesso!" });
    } catch (erro) {
        return res.status(500).json({ error: erro instanceof Error ? erro.message : "Erro desconhecido" });
    }
});

app.listen(PORT, () => {
    console.log(`Servidor rodando em: http://localhost:${PORT}`);
});
