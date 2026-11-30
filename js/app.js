// app.js - liga a interface ao crud e a visualizacao

(function () {
    'use strict';

    const $ = id => document.getElementById(id);
    const esc = Util.escapeHtml;
    let emailEmEdicao = null;
    let timerMensagem = null;

    function mensagem(texto, tipo = 'ok') {
        const el = $('mensagem');
        el.textContent = texto;
        el.className = `mensagem ${tipo}`;
        clearTimeout(timerMensagem);
        timerMensagem = setTimeout(() => el.classList.add('oculto'), 5000);
    }

    // roda uma acao com os botoes travados, mostra o erro (se houver) e redesenha a tela
    async function executar(acao) {
        document.querySelectorAll('button').forEach(b => { b.disabled = true; });
        try {
            await acao();
        } catch (err) {
            mensagem(err.message, 'erro');
        } finally {
            document.querySelectorAll('button').forEach(b => { b.disabled = false; });
            render();
        }
    }

    // ---------- desenho ----------

    function render() {
        const { arquivo, hash, operacao } = Crud.estado();
        let registros;
        try {
            registros = arquivo.registros();
        } catch (err) {
            mensagem(`Os dados do LocalStorage estão corrompidos (${err.message}). Use "Apagar todos os arquivos".`, 'erro');
            return;
        }
        Visual.renderArquivo($('vis-arquivo'), arquivo, registros);
        Visual.renderHash($('vis-diretorio'), $('vis-cestos'), hash, new Map(registros.map(r => [r.endereco, r.usuario.email])));
        renderTabela(registros.filter(r => !r.excluido));
        renderPassos(operacao);
        $('tamanhos').innerHTML =
            `usuarios.db: <b>${arquivo.bytes.length}</b> bytes · diretório: <b>${hash.diretorio.length}</b> bytes · ` +
            `cestos: <b>${hash.cestos.length}</b> bytes`;
    }

    function botoesAcao(email) {
        return (
            `<button type="button" class="pequeno" data-acao="editar" data-email="${esc(email)}">Alterar</button>` +
            `<button type="button" class="pequeno perigo" data-acao="excluir" data-email="${esc(email)}">Excluir</button>`
        );
    }

    function renderTabela(validos) {
        if (validos.length === 0) {
            $('tabela').innerHTML = '<p class="vazio">Nenhum registro válido.</p>';
            return;
        }
        const linhas = validos.map(({ usuario: u, endereco }) =>
            `<tr><td>${u.idUsuario}</td><td>${esc(u.nome)}</td><td>${esc(u.email)}</td><td>${esc(u.perguntaSecreta)}</td>` +
            `<td><code title="${u.hashSenha}">${u.hashSenha.slice(0, 10)}…</code></td><td>@${endereco}</td>` +
            `<td class="acoes">${botoesAcao(u.email)}</td></tr>`).join('');
        $('tabela').innerHTML =
            '<div class="rolagem"><table><thead><tr><th>ID</th><th>Nome</th><th>Email</th><th>Pergunta secreta</th>' +
            `<th>hashSenha</th><th>Endereço</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>`;
    }

    function renderPassos(op) {
        if (!op.titulo) return;
        $('passos').innerHTML =
            `<div class="op-titulo ${op.sucesso === false ? 'falha' : 'sucesso'}">${esc(op.titulo)}</div>` +
            `<ol class="passos">${op.passos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>`;
    }

    function renderResultadoBusca(reg, email) {
        if (!reg) {
            $('resultado-busca').innerHTML = `<p class="vazio">Nenhum usuário com o email <b>${esc(email)}</b>.</p>`;
            return;
        }
        const u = reg.usuario;
        const linhas = [
            ['idUsuario', u.idUsuario],
            ['Nome', esc(u.nome)],
            ['Email', esc(u.email)],
            ['Pergunta', esc(u.perguntaSecreta)],
            ['hashSenha', `<code class="quebra">${u.hashSenha}</code>`],
            ['hashResposta', `<code class="quebra">${u.hashRespostaSecreta}</code>`],
            ['Endereço', `@${reg.endereco} (${reg.fimRegistro - reg.endereco} bytes)`],
        ];
        $('resultado-busca').innerHTML =
            `<dl class="ficha">${linhas.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` +
            `<div class="botoes">${botoesAcao(u.email)}</div>`;
    }

    // ---------- formulario (inclusao e alteracao) ----------

    const CAMPOS_FORM = ['nome', 'email', 'senha', 'pergunta', 'resposta'];

    function lerFormulario() {
        return Object.fromEntries(CAMPOS_FORM.map(c => [c, $(`f-${c}`).value]));
    }

    function modoEdicao(u) {
        emailEmEdicao = u ? u.email : null;
        $('form-usuario').reset();
        if (u) {
            $('f-nome').value = u.nome;
            $('f-email').value = u.email;
            $('f-pergunta').value = u.perguntaSecreta;
            $('f-nome').focus();
        }
        $('f-senha').placeholder = $('f-resposta').placeholder = u ? 'deixe em branco para manter' : '';
        $('titulo-form').textContent = u ? `Alterar usuário ID ${u.idUsuario}` : 'Incluir usuário';
        $('btn-salvar').textContent = u ? 'Salvar alteração' : 'Incluir';
        $('btn-cancelar').classList.toggle('oculto', !u);
    }

    async function editar(email) {
        const reg = await Crud.buscarPorEmail(email);
        if (!reg) throw new Error(`Usuário "${email}" não encontrado.`);
        modoEdicao(reg.usuario);
        $('form-usuario').scrollIntoView({ behavior: 'smooth' });
    }

    async function salvar() {
        if (emailEmEdicao) {
            const r = await Crud.alterar(emailEmEdicao, lerFormulario());
            mensagem(`Usuário ID ${r.usuario.idUsuario} alterado (registro no endereço ${r.endereco}).`);
        } else {
            const r = await Crud.incluir(lerFormulario());
            mensagem(`Usuário "${r.usuario.nome}" incluído com ID ${r.usuario.idUsuario} no endereço ${r.endereco}.`);
        }
        modoEdicao(null);
        $('resultado-busca').innerHTML = '';
    }

    async function excluir(email) {
        if (!confirm(`Excluir o usuário "${email}"?`)) return;
        const u = await Crud.excluir(email);
        mensagem(`Usuário ID ${u.idUsuario} excluído (lápide marcada).`);
        if (emailEmEdicao === u.email) modoEdicao(null);
        $('resultado-busca').innerHTML = '';
    }

    async function buscar() {
        const email = $('b-email').value.trim();
        if (!email) throw new Error('Informe o email para buscar.');
        renderResultadoBusca(await Crud.buscarPorEmail(email), email);
    }

    async function carregarExemplos() {
        const n = await Crud.carregarExemplos();
        mensagem(n ? `${n} usuário(s) de exemplo incluído(s).` : 'Os exemplos já estavam cadastrados.');
    }

    function limpar() {
        if (!confirm('Apagar o arquivo de dados e a Tabela Hash do LocalStorage?')) return;
        Crud.limparTudo();
        modoEdicao(null);
        $('resultado-busca').innerHTML = '';
        mensagem('Arquivos apagados.');
    }

    function alternarModo(m) {
        Visual.setModo(m);
        $('modo-hex').classList.toggle('ativo', m === 'hex');
        $('modo-dec').classList.toggle('ativo', m === 'dec');
        $('explica-modo').textContent = m === 'hex'
            ? 'Hexadecimal sem sinal (00 a FF)'
            : 'Decimal com sinal, como o byte do Java (-128 a 127)';
    }

    // ---------- eventos ----------

    document.addEventListener('DOMContentLoaded', () => {
        $('form-usuario').addEventListener('submit', ev => { ev.preventDefault(); executar(salvar); });
        $('form-busca').addEventListener('submit', ev => { ev.preventDefault(); executar(buscar); });
        $('btn-cancelar').addEventListener('click', () => modoEdicao(null));
        $('btn-exemplos').addEventListener('click', () => executar(carregarExemplos));
        $('btn-limpar').addEventListener('click', () => executar(limpar));
        $('modo-hex').addEventListener('click', () => executar(() => alternarModo('hex')));
        $('modo-dec').addEventListener('click', () => executar(() => alternarModo('dec')));

        // botoes alterar/excluir da tabela e do resultado da busca
        document.addEventListener('click', ev => {
            const b = ev.target.closest('button[data-acao]');
            if (b) executar(() => (b.dataset.acao === 'editar' ? editar(b.dataset.email) : excluir(b.dataset.email)));
        });

        render();
    });
})();
