// app.js - liga a interface ao crud e a visualizacao

(function () {

    const $ = id => document.getElementById(id);
    let emailEmEdicao = null;
    let timerMensagem = null;

    function mensagem(texto, tipo = 'ok') {
        const el = $('mensagem');
        el.textContent = texto;
        el.className = `mensagem ${tipo}`;
        clearTimeout(timerMensagem);
        timerMensagem = setTimeout(() => el.classList.add('oculto'), 4000);
    }

    // roda uma acao com os botoes travados, mostra o erro (se houver) e redesenha a tela
    async function executar(acao) {
        document.querySelectorAll('button').forEach(b => { b.disabled = true; });
        try {
            await acao();
        } catch (err) {
            mensagem(err.message, 'erro');
        } finally {
            render();
        }
    }

    function render() {
        const { arquivo, hash } = Crud.estado();
        Visual.renderArquivo($('vis-arquivo'), arquivo, arquivo.registros());
        Visual.renderHash($('vis-diretorio'), $('vis-cestos'), hash);
        document.querySelectorAll('button').forEach(b => { b.disabled = false; });
    }

    // ---------- formulario (inclusao e alteracao) ----------

    const CAMPOS_FORM = ['nome', 'email', 'senha', 'pergunta', 'resposta'];

    function modoEdicao(u) {
        emailEmEdicao = u ? u.email : null;
        $('form-usuario').reset();
        if (u) {
            $('f-nome').value = u.nome;
            $('f-email').value = u.email;
            $('f-pergunta').value = u.perguntaSecreta;
        }
        $('f-senha').placeholder = u ? 'Senha (em branco mantém)' : 'Senha';
        $('f-resposta').placeholder = u ? 'Resposta (em branco mantém)' : 'Resposta secreta';
        $('titulo-form').textContent = u ? `Alterar usuário id ${u.idUsuario}` : 'Incluir usuário';
        $('btn-salvar').textContent = u ? 'Salvar' : 'Incluir';
        $('btn-cancelar').classList.toggle('oculto', !u);
    }

    async function salvar() {
        const dados = Object.fromEntries(CAMPOS_FORM.map(c => [c, $(`f-${c}`).value]));
        if (emailEmEdicao) {
            await Crud.alterar(emailEmEdicao, dados);
            mensagem('Usuário alterado.');
        } else {
            const r = await Crud.incluir(dados);
            mensagem(`Usuário incluído com id ${r.usuario.idUsuario}.`);
        }
        modoEdicao(null);
        $('resultado-busca').textContent = '';
    }

    async function editar(email) {
        const reg = await Crud.buscarPorEmail(email);
        if (!reg) throw new Error('Usuário não encontrado.');
        modoEdicao(reg.usuario);
        $('f-nome').focus();
    }

    async function excluir(email) {
        if (!confirm(`Excluir ${email}?`)) return;
        await Crud.excluir(email);
        if (emailEmEdicao === email) modoEdicao(null);
        $('resultado-busca').textContent = '';
        mensagem('Usuário excluído.');
    }

    async function buscar() {
        const reg = await Crud.buscarPorEmail($('b-email').value);
        $('resultado-busca').textContent = reg ? `id ${reg.usuario.idUsuario} · ${reg.usuario.nome} · @${reg.endereco}` : 'Não encontrado.';
    }

    function limpar() {
        if (!confirm('Apagar todos os dados?')) return;
        Crud.limparTudo();
        modoEdicao(null);
        $('resultado-busca').textContent = '';
    }

    function alternarModo(m) {
        Visual.setModo(m);
        $('modo-hex').classList.toggle('ativo', m === 'hex');
        $('modo-dec').classList.toggle('ativo', m === 'dec');
    }

    // ---------- eventos ----------

    document.addEventListener('DOMContentLoaded', () => {
        $('form-usuario').addEventListener('submit', ev => { ev.preventDefault(); executar(salvar); });
        $('form-busca').addEventListener('submit', ev => { ev.preventDefault(); executar(buscar); });
        $('btn-cancelar').addEventListener('click', () => modoEdicao(null));
        $('btn-exemplos').addEventListener('click', () => executar(Crud.carregarExemplos));
        $('btn-limpar').addEventListener('click', () => executar(limpar));
        $('modo-hex').addEventListener('click', () => executar(() => alternarModo('hex')));
        $('modo-dec').addEventListener('click', () => executar(() => alternarModo('dec')));

        // botoes alterar/excluir de cada registro
        document.addEventListener('click', ev => {
            const b = ev.target.closest('button[data-acao]');
            if (b) executar(() => (b.dataset.acao === 'editar' ? editar(b.dataset.email) : excluir(b.dataset.email)));
        });

        render();
    });
})();
