// visual.js - desenha os vetores de bytes como grades coloridas

const Visual = (() => {

    const esc = Util.escapeHtml;
    let modo = 'hex';

    const CLASSES = {
        idUsuario: 'c-id',
        nome: 'c-nome',
        email: 'c-email',
        hashSenha: 'c-hsenha',
        perguntaSecreta: 'c-pergunta',
        hashRespostaSecreta: 'c-hresp',
    };

    function setModo(m) {
        modo = m;
    }

    // caractere ascii imprimivel do byte, ou '' se nao for imprimivel
    function caractere(b) {
        const u = b & 0xff;
        return u >= 32 && u < 127 ? String.fromCharCode(u) : '';
    }

    // celulas dos bytes [inicio, fim); comTexto mostra o caractere abaixo de cada byte
    function celulas(bytes, inicio, fim, classe, titulo, tocados, comTexto = false) {
        let html = '';
        for (let o = inicio; o < fim; o++) {
            const b = bytes[o];
            const destaque = tocados.some(([i, f]) => o >= i && o < f) ? ' destaque' : '';
            html +=
                `<span class="b ${classe}${destaque}" title="byte ${o} · ${esc(titulo)}">` +
                `<span class="v">${modo === 'hex' ? Util.hex(b) : b}</span>` +
                `<span class="r">${comTexto ? esc(caractere(b)) : ''}</span></span>`;
        }
        return html;
    }

    function bloco(titulo, bytesHtml, classe = '') {
        return `<div class="bloco ${classe}"><div class="titulo">${titulo}</div><div class="bytes">${bytesHtml}</div></div>`;
    }

    function botoes(email) {
        return (
            `<span class="acoes"><button type="button" data-acao="editar" data-email="${esc(email)}">Alterar</button>` +
            `<button type="button" class="perigo" data-acao="excluir" data-email="${esc(email)}">Excluir</button></span>`
        );
    }

    function renderArquivo(el, arquivo, registros) {
        const { bytes, tocados } = arquivo;
        const id = arquivo.ultimoId();
        let html = bloco(`<b>Cabeçalho</b> · último id = ${id}`, celulas(bytes, 0, 4, 'c-cab', `último id = ${id}`, tocados));

        if (registros.length === 0) html += '<p class="vazio">Arquivo vazio.</p>';

        for (const reg of registros) {
            const { endereco: e, usuario: u } = reg;
            let cel = celulas(bytes, e, e + 1, 'c-lapide', reg.excluido ? 'excluído' : 'válido', tocados);
            cel += celulas(bytes, e + 1, e + 3, 'c-tam', `tamanho = ${reg.tamanho}`, tocados);
            for (const campo of reg.campos) {
                const classe = CLASSES[campo.nome];
                const titulo = `${campo.nome} = ${u[campo.nome]}`;
                if (campo.texto) {
                    // os 2 primeiros bytes da String guardam o comprimento
                    cel += celulas(bytes, campo.inicio, campo.inicio + 2, `${classe} pref`, `${campo.nome}: comprimento`, tocados);
                    cel += celulas(bytes, campo.inicio + 2, campo.fim, classe, titulo, tocados, true);
                } else {
                    cel += celulas(bytes, campo.inicio, campo.fim, classe, titulo, tocados);
                }
            }
            cel += celulas(bytes, reg.fimDados, reg.fimRegistro, 'c-livre', 'sem uso', tocados);

            const selo = reg.excluido ? '<span class="selo excl">excluído</span>' : '<span class="selo ok">válido</span>';
            const titulo = `<b>@${e}</b> · id ${u.idUsuario} · ${selo} · ${esc(u.email)}` + (reg.excluido ? '' : botoes(u.email));
            html += bloco(titulo, cel, reg.excluido ? 'excluido' : '');
        }
        el.innerHTML = html;
    }

    function renderHash(elDir, elCestos, hash) {
        const { diretorio, cestos, tocadosDir, tocadosCestos } = hash;
        const { profundidade: p, ponteiros, cestos: lista } = hash.mapear();
        const H = HashExtensivel;

        let dir = bloco(`p = ${p}`, celulas(diretorio, 0, 4, 'c-pglobal', `profundidade global = ${p}`, tocadosDir));
        ponteiros.forEach((end, i) => {
            const o = 4 + 4 * i;
            dir += bloco(`<code>${H.binario(i, p)}</code> → @${end}`, celulas(diretorio, o, o + 4, i % 2 ? 'c-ptr alt' : 'c-ptr', `ponteiro ${i} = ${end}`, tocadosDir));
        });
        elDir.innerHTML = `<div class="diretorio">${dir}</div>`;

        let html = '';
        for (const c of lista) {
            const e = c.endereco;
            let cel = celulas(cestos, e, e + 4, 'c-plocal', `profundidade local = ${c.profundidadeLocal}`, tocadosCestos);
            cel += celulas(cestos, e + 4, e + 8, 'c-qtd', `quantidade = ${c.quantidade}`, tocadosCestos);
            for (let k = 0; k < H.CAPACIDADE; k++) {
                const o = e + H.TAM_CABECALHO_CESTO + k * H.TAM_PAR;
                const par = c.pares[k];
                if (par) {
                    cel += celulas(cestos, o, o + 4, 'c-chave', `chave = ${par.chave}`, tocadosCestos);
                    cel += celulas(cestos, o + 4, o + 8, 'c-endreg', `endereço = ${par.endereco}`, tocadosCestos);
                } else {
                    cel += celulas(cestos, o, o + H.TAM_PAR, 'c-vazio', 'livre', tocadosCestos);
                }
            }
            html += bloco(`<b>Cesto @${e}</b> · prof. local ${c.profundidadeLocal} · ${c.quantidade}/${H.CAPACIDADE}`, cel);
        }
        elCestos.innerHTML = html;
    }

    return { setModo, renderArquivo, renderHash };
})();
