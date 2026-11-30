// crud.js - operacoes do crud sobre os vetores de bytes, com persistencia no LocalStorage
//
// cada operacao e atomica: se der erro no meio, os vetores sao recarregados do LocalStorage
// e nada do que foi feito e gravado.

const Crud = (() => {

    const CHAVES = {
        arquivo: 'aed3.tp4.usuarios.db',
        diretorio: 'aed3.tp4.usuarios.hash.diretorio',
        cestos: 'aed3.tp4.usuarios.hash.cestos',
    };
    const LIMITES = { nome: 100, email: 120, senha: 100, pergunta: 150, resposta: 100 };
    const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    let arquivo, hash;

    const ler = chave => Util.textoParaBytes(localStorage.getItem(chave));

    function carregar() {
        arquivo = new Arquivo.ArquivoDados(ler(CHAVES.arquivo));
        hash = new HashExtensivel.Hash(ler(CHAVES.diretorio), ler(CHAVES.cestos));
    }

    // grava os tres vetores; se o LocalStorage encher no meio, volta os valores antigos
    // para o arquivo e a hash nao ficarem em versoes diferentes
    function salvar() {
        const novos = { arquivo: arquivo.bytes, diretorio: hash.diretorio, cestos: hash.cestos };
        const antigos = {};
        for (const k in CHAVES) antigos[k] = localStorage.getItem(CHAVES[k]);
        const gravadas = [];
        try {
            for (const k in CHAVES) {
                localStorage.setItem(CHAVES[k], Util.bytesParaTexto(novos[k]));
                gravadas.push(k);
            }
        } catch {
            // so as chaves ja gravadas mudaram; a que falhou continua com o valor antigo
            for (const k of gravadas) {
                if (antigos[k] === null) localStorage.removeItem(CHAVES[k]);
                else localStorage.setItem(CHAVES[k], antigos[k]);
            }
            throw new Error('Sem espaço no LocalStorage. Nada foi gravado.');
        }
    }

    // executa uma operacao: grava se der certo, desfaz se der erro
    async function operar(fn) {
        carregar();
        try {
            const r = await fn();
            salvar();
            return r;
        } catch (e) {
            carregar();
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
        if (!d.nome) throw new Error('Informe o nome.');
        if (!REGEX_EMAIL.test(d.email)) throw new Error('Email inválido.');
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
            if (!reg.excluido && reg.usuario.email === email) return reg;
        }
        return null;
    }

    function exigirEmailLivre(email) {
        if (localizar(email)) throw new Error(`Já existe um usuário com o email ${email}.`);
    }

    function buscarOuFalhar(email) {
        const reg = localizar(email);
        if (!reg) throw new Error(`Usuário ${email} não encontrado.`);
        return reg;
    }

    function incluir(dados) {
        return operar(async () => {
            const d = validar(dados, true);
            exigirEmailLivre(d.email);
            const r = arquivo.inserir({
                nome: d.nome,
                email: d.email,
                hashSenha: await Util.sha256Hex(d.senha),
                perguntaSecreta: d.pergunta,
                hashRespostaSecreta: await Util.sha256Hex(d.resposta),
            });
            hash.inserir(d.email, r.endereco);
            return r;
        });
    }

    function buscarPorEmail(email) {
        return operar(() => localizar(Util.normalizarEmail(email)));
    }

    // senha e resposta em branco mantem os hashes atuais
    function alterar(emailOriginal, dados) {
        return operar(async () => {
            const d = validar(dados, false);
            const original = Util.normalizarEmail(emailOriginal);
            const atual = buscarOuFalhar(original);
            const u = atual.usuario;
            if (d.pergunta !== u.perguntaSecreta && !d.resposta) {
                throw new Error('Ao trocar a pergunta secreta, informe a nova resposta.');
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
            const r = arquivo.atualizar(atual.endereco, novo);
            if (emailMudou) {
                hash.remover(original, atual.endereco);
                hash.inserir(d.email, r.endereco);
            } else if (r.moveu) {
                hash.alterarPar(d.email, atual.endereco, r.endereco);
            }
            return { usuario: novo, endereco: r.endereco };
        });
    }

    function excluir(email) {
        return operar(() => {
            const e = Util.normalizarEmail(email);
            const atual = buscarOuFalhar(e);
            arquivo.excluir(atual.endereco);
            hash.remover(e, atual.endereco);
            return atual.usuario;
        });
    }

    function limparTudo() {
        Object.values(CHAVES).forEach(k => localStorage.removeItem(k));
        carregar();
    }

    const EXEMPLOS = [
        ['Rafael', 'Rafael@email.com', 'senha123', 'Qual seu nome?', 'Rafael'],
        ['Nome', 'Nome@email.com', 'eba342f3m', 'Cidade onde você nasceu?', 'Belo Horizonte'],
        ['April', 'april@pucminas.br', 'asdc324233g24', 'Nome do seu primeiro animal de estimacao?', 'Bola'],
    ];

    // inclui os exemplos um a um; emails ja cadastrados sao ignorados
    async function carregarExemplos() {
        for (const [nome, email, senha, pergunta, resposta] of EXEMPLOS) {
            await incluir({ nome, email, senha, pergunta, resposta }).catch(() => {});
        }
        carregar(); // limpa os destaques
    }

    function estado() {
        if (!arquivo) carregar();
        return { arquivo, hash };
    }

    return { incluir, buscarPorEmail, alterar, excluir, limparTudo, carregarExemplos, estado };
})();

