
const { randomBytes } = require("node:crypto");
const { Pool } = require("pg");

const db = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    connectionTimeoutMillis: 10000,
    database: process.env.DB_NAME,
    ssl: {
        ca: process.env.DB_CA.replace(/\\n/g, "\n"),
        rejectUnauthorized: true
    }
});
console.log("Iniciando teste de conexão...");

db.connect()
    .then(conexao => {
        console.log("PostgreSQL conectado!");

        return conexao.query("SELECT NOW()")
            .then(resultado => {
                console.log("Horário do servidor:", resultado.rows[0].now);
            })
            .finally(() => conexao.release());
    })
    .catch(erro => {
        console.error("Falha na conexão com PostgreSQL:");
        console.error(erro);
    });

// CADASTRAR USUÁRIO
async function cadastrarUsuario(nome, email, senha, perfil) {
    const resultado = await db.query(
        `INSERT INTO usuarios (nome, email, senha, perfil)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [nome, email, senha, perfil]
    );

    return resultado.rows[0].id;
}

// BUSCAR TURMAS DO ALUNO
async function buscarTurmasAluno(alunoId) {
    const resultado = await db.query(
        `SELECT turmas.id, turmas.nome, disciplinas.nome AS disciplina
         FROM turmas
         INNER JOIN turma_alunos ON turmas.id = turma_alunos.turma_id
         INNER JOIN disciplinas ON turmas.disciplina_id = disciplinas.id
         WHERE turma_alunos.aluno_id = $1`,
        [alunoId]
    );

    return resultado.rows;
}

// BUSCAR USUÁRIO POR EMAIL
async function buscarUsuarioEmail(email) {
    const resultado = await db.query(
        "SELECT * FROM usuarios WHERE email = $1",
        [email]
    );

    return resultado.rows[0];
}

// BUSCAR USUÁRIO POR ID
async function buscarUsuarioId(id) {
    const resultado = await db.query(
        "SELECT id, nome, email, perfil FROM usuarios WHERE id = $1",
        [id]
    );

    return resultado.rows[0];
}

// BUSCAR TURMA PELO CÓDIGO
async function buscarTurmaCodigo(codigo) {
    const resultado = await db.query(
        "SELECT * FROM turmas WHERE codigo = $1",
        [codigo]
    );

    return resultado.rows[0];
}

// VERIFICAR MATRÍCULA
async function verificarMatricula(turmaId, alunoId) {
    const resultado = await db.query(
        `SELECT * FROM turma_alunos
         WHERE turma_id = $1 AND aluno_id = $2`,
        [turmaId, alunoId]
    );

    return resultado.rows[0];
}

// MATRICULAR ALUNO
async function matricularAluno(turmaId, alunoId) {
    const resultado = await db.query(
        `INSERT INTO turma_alunos (turma_id, aluno_id)
         VALUES ($1, $2)
         RETURNING id`,
        [turmaId, alunoId]
    );

    return resultado.rows[0].id;
}

// BUSCAR ATIVIDADES DO ALUNO
async function buscarAtividadesAluno(alunoId) {
    const resultado = await db.query(
        `SELECT
            atividades.id,
            atividades.turma_id,
            atividades.titulo,
            atividades.descricao,
            atividades.tipo,
            TO_CHAR(atividades.data_entrega, 'DD/MM/YYYY') AS prazo,
            turmas.nome AS turma
         FROM atividades
         INNER JOIN turmas ON atividades.turma_id = turmas.id
         INNER JOIN turma_alunos ON turmas.id = turma_alunos.turma_id
         WHERE turma_alunos.aluno_id = $1
         ORDER BY atividades.data_entrega ASC NULLS LAST,
                  atividades.id`,
        [alunoId]
    );

    return resultado.rows;
}

// LISTAR TURMAS
async function listarTurmas() {
    const resultado = await db.query(
        "SELECT id, nome, codigo FROM turmas"
    );

    return resultado.rows;
}

// LISTAR PROFESSORES
async function listarProfessores() {
    const resultado = await db.query(
        `SELECT id, nome, email
         FROM usuarios
         WHERE perfil = 'professor'`
    );

    return resultado.rows;
}

// LISTAR ALUNOS
async function listarAlunos() {
    const resultado = await db.query(
        `SELECT id, nome, email
         FROM usuarios
         WHERE perfil = 'aluno'`
    );

    return resultado.rows;
}

// LISTAR TURMAS DO PROFESSOR
async function listarTurmasProfessor(professorId) {
    const resultado = await db.query(
        `SELECT
            t.id,
            t.nome,
            t.codigo,
            d.nome AS disciplina,
            (
                SELECT COUNT(*)
                FROM turma_alunos
                WHERE turma_id = t.id
            ) AS alunos
         FROM turmas t
         JOIN disciplinas d ON d.id = t.disciplina_id
         WHERE t.professor_id = $1
         ORDER BY t.id`,
        [professorId]
    );

    return resultado.rows;
}

// LISTAR ATIVIDADES DO PROFESSOR
async function listarAtividadesProfessor(professorId) {
    const resultado = await db.query(
        `SELECT
            a.id,
            a.turma_id,
            a.titulo,
            a.tipo,
            TO_CHAR(a.data_entrega, 'YYYY-MM-DD') AS data
         FROM atividades a
         JOIN turmas t ON t.id = a.turma_id
         WHERE t.professor_id = $1
         ORDER BY a.data_entrega ASC NULLS LAST, a.id`,
        [professorId]
    );

    return resultado.rows;
}

// CRIAR TURMA
async function criarTurma(professorId, nome, disciplina) {
    const conexao = await db.connect();

    try {
        await conexao.query("BEGIN");

        const disciplinas = await conexao.query(
            `SELECT id FROM disciplinas
             WHERE nome = $1
             ORDER BY id
             LIMIT 1`,
            [disciplina]
        );

        let disciplinaId;

        if (disciplinas.rows.length > 0) {
            disciplinaId = disciplinas.rows[0].id;
        } else {
            const novaDisciplina = await conexao.query(
                `INSERT INTO disciplinas (nome)
                 VALUES ($1)
                 RETURNING id`,
                [disciplina]
            );

            disciplinaId = novaDisciplina.rows[0].id;
        }

        const codigo = randomBytes(4).toString("hex").toUpperCase();

        const turma = await conexao.query(
            `INSERT INTO turmas
             (nome, codigo, disciplina_id, professor_id)
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [nome, codigo, disciplinaId, professorId]
        );

        await conexao.query("COMMIT");

        return {
            id: turma.rows[0].id,
            nome,
            disciplina,
            codigo,
            alunos: 0,
            atividades: []
        };

    } catch (erro) {
        await conexao.query("ROLLBACK");
        throw erro;

    } finally {
        conexao.release();
    }
}

// CRIAR ATIVIDADE
async function criarAtividade(
    professorId,
    turmaId,
    { titulo, tipo, data, descricao }
) {
    const resultado = await db.query(
        `INSERT INTO atividades
         (turma_id, titulo, descricao, tipo, data_entrega)
         SELECT id, $1, $2, $3, $4
         FROM turmas
         WHERE id = $5 AND professor_id = $6
         RETURNING id`,
        [
            titulo,
            descricao || "",
            tipo,
            data,
            turmaId,
            professorId
        ]
    );

    return resultado.rows[0]?.id ?? null;
}

// CONSULTA GENÉRICA
async function consultar(sql, valores = []) {
    const resultado = await db.query(sql, valores);

    return resultado.rows;
}

// EXPORTAÇÕES
module.exports = {
    consultar,
    cadastrarUsuario,
    buscarUsuarioEmail,
    buscarUsuarioId,
    matricularAluno,
    verificarMatricula,
    buscarTurmaCodigo,
    buscarTurmasAluno,
    buscarAtividadesAluno,
    listarTurmas,
    listarAlunos,
    listarProfessores,
    listarTurmasProfessor,
    listarAtividadesProfessor,
    criarTurma,
    criarAtividade
};
