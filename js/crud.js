// crud.js - operacoes do crud sobre os vetores de bytes, com persistencia no LocalStorage
//
// cada operacao e atomica: se der erro no meio, os vetores sao recarregados do LocalStorage
// e nada do que foi feito e gravado.

const Crud = (() => {
    'use strict';

    const CHAVES = {
        arquivo: 'aed3.tp4.usuarios.db',
        diretorio: 'aed3.tp4.usuarios.hash.diretorio',
        cestos: 'aed3.tp4.usuarios.hash.cestos',
    };
    const LIMITES = { nome: 100, email: 120, senha: 100, pergunta: 150, resposta: 100 };
    const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    let storage = globalThis.localStorage;
    let arquivo, hash;
    let operacao = { titulo: '', passos: [], sucesso: null };

    const registrar = msg => operacao.passos.push(msg);
    const ler = chave => Util.textoParaBytes(storage.getItem(chave));

    function carregar() {
        arquivo = new Arquivo.ArquivoDados(ler(CHAVES.arquivo), registrar);
        hash = new HashExtensivel.Hash(ler(CHAVES.diretorio), ler(CHAVES.cestos), registrar);
    }

    function salvar() {
        storage.setItem(CHAVES.arquivo, Util.bytesParaTexto(arquivo.bytes));
        storage.setItem(CHAVES.diretorio, Util.bytesParaTexto(hash.diretorio));
        storage.setItem(CHAVES.cestos, Util.bytesParaTexto(hash.cestos));
    }

    // permite usar outro armazenamento (testes fora do navegador)
    function usarStorage(s) {
        storage = s;
        carregar();
    }

    // executa uma operacao: grava se der certo, desfaz se der erro
    async function operar(titulo, fn) {
        carregar();
        operacao = { titulo, passos: [], sucesso: null };
        try {
            const r = await fn();
            salvar();
            operacao.sucesso = true;
            return r;
        } catch (e) {
            carregar();
            operacao.sucesso = false;
            registrar(`✗ ${e.message} Nada foi gravado.`);
            throw e;
        }
    }

    function validar(dados, inclusao) {
        const d = {
            nome: String(dados.nome || '').trim(),
            email: Util.normalizarEmail(dados.email || ''),
            senha: String(dados.senha || ''),
            pergunta: String(dados.pergunta || '').trim(),
            resposta: Util.normalizar(dados.resposta || ''),
        };
        if (!d.nome) throw new Error('Informe o nome completo.');
        if (!REGEX_EMAIL.test(d.email)) throw new Error('Informe um email válido.');
        if (inclusao && !d.senha) throw new Error('Informe a senha.');
        if (!d.pergunta) throw new Error('Informe a pergunta secreta.');
        if (inclusao && !d.resposta) throw new Error('Informe a resposta secreta.');
        for (const campo in LIMITES) {
            if (d[campo].length > LIMITES[campo]) throw new Error(`O campo ${campo} aceita no máximo ${LIMITES[campo]} caracteres.`);
        }
        return d;
    }

    // busca pelo indice e confere o email lendo o registro no arquivo
    function localizar(email) {
        for (const endereco of hash.buscar(email)) {
            const reg = arquivo.ler(endereco);
            arquivo.marcarLeitura(endereco);
            if (!reg.excluido && reg.usuario.email === email) {
                registrar(`Arquivo: registro ${endereco} lido (ID ${reg.usuario.idUsuario}); o email confere.`);
                return reg;
            }
            registrar(`Arquivo: o registro ${endereco} tem outro email (colisão de hashCode).`);
        }
        return null;
    }

    function exigirEmailLivre(email) {
        registrar(`Verificando se o email "${email}" já está cadastrado:`);
        if (localizar(email)) throw new Error(`Já existe um usuário com o email "${email}".`);
    }

    function incluir(dados) {
        return operar('Inclusão', async () => {
            const d = validar(dados, true);
            exigirEmailLivre(d.email);
            const hashSenha = await Util.sha256Hex(d.senha);
            const hashResposta = await Util.sha256Hex(d.resposta);
            registrar(`Senha → SHA-256 = ${hashSenha.slice(0, 16)}…`);
            registrar(`Resposta normalizada "${d.resposta}" → SHA-256 = ${hashResposta.slice(0, 16)}…`);
            const r = arquivo.inserir({
                nome: d.nome,
                email: d.email,
                hashSenha,
                perguntaSecreta: d.pergunta,
                hashRespostaSecreta: hashResposta,
            });
            hash.inserir(d.email, r.endereco);
            return r;
        });
    }

    function buscarPorEmail(email) {
        return operar('Busca por email', () => {
            const e = Util.normalizarEmail(email);
            const reg = localizar(e);
            if (!reg) registrar(`Nenhum usuário com o email "${e}".`);
            return reg;
        });
    }

    function buscarOuFalhar(email) {
        const reg = localizar(email);
        if (!reg) throw new Error(`Usuário "${email}" não encontrado.`);
        return reg;
    }

    // senha e resposta em branco mantem os hashes atuais
    function alterar(emailOriginal, dados) {
        return operar('Alteração', async () => {
            const d = validar(dados, false);
            const original = Util.normalizarEmail(emailOriginal);
            registrar(`Localizando o usuário "${original}":`);
            const atual = buscarOuFalhar(original);
            const u = atual.usuario;
            if (d.pergunta !== u.perguntaSecreta && !d.resposta) {
                throw new Error('Ao trocar a pergunta secreta, informe também a nova resposta.');
            }
            const emailMudou = d.email !== original;
            if (emailMudou) exigirEmailLivre(d.email);

            const novo = {
                idUsuario: u.idUsuario,
                nome: d.nome,
                email: d.email,
                hashSenha: d.senha ? await Util.sha256Hex(d.senha) : u.hashSenha,
                perguntaSecreta: d.pergunta,
                hashRespostaSecreta: d.resposta ? await Util.sha256Hex(d.resposta) : u.hashRespostaSecreta,
            };
            registrar(d.senha ? 'Nova senha: hash SHA-256 recalculado.' : 'Senha mantida.');
            registrar(d.resposta ? 'Nova resposta: hash SHA-256 recalculado.' : 'Resposta secreta mantida.');

            const r = arquivo.atualizar(atual.endereco, novo);
            if (emailMudou) {
                registrar('Índice: sai a chave do email antigo e entra a do novo.');
                hash.remover(original, atual.endereco);
                hash.inserir(d.email, r.endereco);
            } else if (r.moveu) {
                hash.alterarPar(d.email, atual.endereco, r.endereco);
            } else {
                registrar('Índice: email e endereço não mudaram, a Tabela Hash continua igual.');
            }
            return { usuario: novo, endereco: r.endereco };
        });
    }

    function excluir(email) {
        return operar('Exclusão', () => {
            const e = Util.normalizarEmail(email);
            const atual = buscarOuFalhar(e);
            arquivo.excluir(atual.endereco);
            hash.remover(e, atual.endereco);
            return atual.usuario;
        });
    }

    function limparTudo() {
        Object.values(CHAVES).forEach(k => storage.removeItem(k));
        carregar();
        operacao = { titulo: 'Arquivos apagados', passos: ['Os três vetores de bytes foram apagados e recriados vazios.'], sucesso: true };
    }

    const EXEMPLOS = [
        ['Ana Beatriz Souza', 'ana.souza@email.com', 'senha123', 'Nome do seu primeiro animal de estimação?', 'Totó'],
        ['Bruno Carvalho', 'bruno.c@email.com', 'bruno2024', 'Cidade onde você nasceu?', 'Belo Horizonte'],
        ['Carla Mendes', 'carla.m@pucminas.br', 'cm#2025', 'Nome da sua escola primária?', 'Escola Estadual João Pinheiro'],
        ['Diego Alves', 'diego@email.com', 'd1e2g3o4', 'Seu prato preferido?', 'Feijão tropeiro'],
        ['Elisa Rocha', 'elisa.rocha@email.com', 'elisa!', 'Nome da sua avó materna?', 'Conceição'],
        ['Fábio Lima', 'fabio.lima@pucminas.br', 'fl@aed3', 'Time do coração?', 'Atlético'],
        ['Gabriela Nunes', 'gabi.nunes@email.com', 'gabi1234', 'Primeiro show que assistiu?', 'Skank'],
        ['Henrique Prado', 'henrique.p@email.com', 'hp9876', 'Modelo do seu primeiro carro?', 'Fusca'],
    ];

    // inclui os exemplos um a um; emails ja cadastrados sao ignorados
    async function carregarExemplos() {
        let incluidos = 0;
        const passos = [];
        for (const [nome, email, senha, pergunta, resposta] of EXEMPLOS) {
            try {
                await incluir({ nome, email, senha, pergunta, resposta });
                incluidos++;
            } catch {
                // email repetido
            }
            passos.push(`— ${email}`, ...operacao.passos);
        }
        carregar(); // limpa os destaques
        operacao = { titulo: 'Carregar exemplos', passos, sucesso: true };
        return incluidos;
    }

    function estado() {
        if (!arquivo) carregar();
        return { arquivo, hash, operacao };
    }

    return { incluir, buscarPorEmail, alterar, excluir, limparTudo, carregarExemplos, estado, usarStorage };
})();

if (typeof module !== 'undefined') module.exports = Crud;
