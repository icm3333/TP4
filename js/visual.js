// visual.js - desenha os vetores de bytes como grades coloridas

const Visual = (() => {
    'use strict';

    const esc = Util.escapeHtml;
    let modo = 'hex';

    const CAMPOS = {
        idUsuario: ['idUsuario (int)', 'c-id'],
        nome: ['nome (String)', 'c-nome'],
        email: ['email (String)', 'c-email'],
        hashSenha: ['hashSenha (String)', 'c-hsenha'],
        perguntaSecreta: ['perguntaSecreta (String)', 'c-pergunta'],
        hashRespostaSecreta: ['hashRespostaSecreta (String)', 'c-hresp'],
    };

    function setModo(m) {
        modo = m;
    }

    const encurtar = (s, max) => (s.length > max ? s.slice(0, max) + '…' : s);

    // celulas dos bytes [inicio, fim); comTexto mostra o caractere ascii abaixo de cada byte
    function celulas(bytes, inicio, fim, classe, titulo, tocados, comTexto = false) {
        let html = '';
        for (let o = inicio; o < fim; o++) {
            const b = bytes[o];
            const destaque = tocados.some(([i, f]) => o >= i && o < f) ? ' destaque' : '';
            html +=
                `<span class="b ${classe}${destaque}" title="Byte ${o} · ${esc(titulo)}">` +
                `<span class="v">${modo === 'hex' ? Util.hex(b) : b}</span>` +
                `<span class="r">${comTexto ? esc(Util.caractere(b)) : ''}</span></span>`;
        }
        return html;
    }

    function bloco(titulo, conteudo, classe = '') {
        return `<div class="bloco ${classe}"><div class="bloco-titulo">${titulo}</div>${conteudo}</div>`;
    }

    function renderArquivo(el, arquivo, registros) {
        const { bytes, tocados } = arquivo;
        const id = arquivo.ultimoId();
        let html = bloco(
            `<b>Cabeçalho</b> · bytes 0–3 · último ID usado = ${id}`,
            `<div class="bytes">${celulas(bytes, 0, 4, 'c-cab', `Cabeçalho: último ID = ${id}`, tocados)}</div>`,
        );

        if (registros.length === 0) {
            html += '<p class="vazio">Nenhum registro no arquivo. Inclua um usuário ou carregue os exemplos.</p>';
        }

        for (const reg of registros) {
            const { endereco: e, usuario: u } = reg;
            const situacao = reg.excluido ? 'excluído' : 'válido';
            let cel = celulas(bytes, e, e + 1, 'c-lapide', `Lápide = ${bytes[e]} (${situacao})`, tocados);
            cel += celulas(bytes, e + 1, e + 3, 'c-tam', `Tamanho dos dados = ${reg.tamanho} bytes`, tocados);
            for (const campo of reg.campos) {
                const [rotulo, classe] = CAMPOS[campo.nome];
                const valor = u[campo.nome];
                if (campo.texto) {
                    cel += celulas(bytes, campo.inicio, campo.inicio + 2, `${classe} pref`, `${rotulo}: comprimento = ${campo.fim - campo.inicio - 2} bytes`, tocados);
                    cel += celulas(bytes, campo.inicio + 2, campo.fim, classe, `${rotulo} = "${encurtar(valor, 70)}"`, tocados, true);
                } else {
                    cel += celulas(bytes, campo.inicio, campo.fim, classe, `${rotulo} = ${valor}`, tocados);
                }
            }
            cel += celulas(bytes, reg.fimDados, reg.fimRegistro, 'c-livre', 'Espaço sem uso (sobra de uma alteração)', tocados);

            html += bloco(
                `<b>Registro @ ${e}</b> · ID ${u.idUsuario} · ` +
                `<span class="selo ${reg.excluido ? 'selo-excl' : 'selo-ok'}">${situacao}</span> · ` +
                `${reg.fimRegistro - e} bytes (${e}–${reg.fimRegistro - 1}) · ${esc(encurtar(u.email, 40))}`,
                `<div class="bytes">${cel}</div>`,
                reg.excluido ? 'registro excluido' : 'registro',
            );
        }
        el.innerHTML = html;
    }

    // emails: Map endereco -> email, para mostrar a qual usuario cada par aponta
    function renderHash(elDir, elCestos, hash, emails) {
        const { diretorio, cestos, tocadosDir, tocadosCestos } = hash;
        const { profundidade: p, ponteiros, cestos: lista } = hash.mapear();
        const H = HashExtensivel;
        const entrada = (rotulo, conteudo) => `<div class="entrada"><div class="entrada-rotulo">${rotulo}</div><div class="bytes">${conteudo}</div></div>`;

        let dir = entrada(`p global = ${p}`, celulas(diretorio, 0, 4, 'c-pglobal', `Profundidade global = ${p}`, tocadosDir));
        ponteiros.forEach((end, i) => {
            const o = 4 + 4 * i;
            const classe = i % 2 ? 'c-ptr alt' : 'c-ptr';
            dir += entrada(`<code>${H.binario(i, p)}</code> → cesto ${end}`, celulas(diretorio, o, o + 4, classe, `Posição ${i}: ponteiro para o cesto ${end}`, tocadosDir));
        });
        elDir.innerHTML = `<div class="entradas">${dir}</div>`;

        let html = '';
        for (const c of lista) {
            const e = c.endereco;
            let cel = celulas(cestos, e, e + 4, 'c-plocal', `Profundidade local = ${c.profundidadeLocal}`, tocadosCestos);
            cel += celulas(cestos, e + 4, e + 8, 'c-qtd', `Quantidade de pares = ${c.quantidade}`, tocadosCestos);
            for (let k = 0; k < H.CAPACIDADE; k++) {
                const o = e + H.TAM_CABECALHO_CESTO + k * H.TAM_PAR;
                const par = c.pares[k];
                if (par) {
                    const email = emails.get(par.endereco) || '?';
                    cel += celulas(cestos, o, o + 4, 'c-chave', `Par ${k}: chave = hashCode("${email}") = ${par.chave}`, tocadosCestos);
                    cel += celulas(cestos, o + 4, o + 8, 'c-endreg', `Par ${k}: endereço no arquivo = ${par.endereco} (${email})`, tocadosCestos);
                } else {
                    cel += celulas(cestos, o, o + H.TAM_PAR, 'c-vazio', `Posição ${k} livre`, tocadosCestos);
                }
            }
            const apontam = ponteiros.flatMap((end, i) => (end === e ? [`<code>${H.binario(i, p)}</code>`] : []));
            const pares = c.pares
                .map(par => `<li><code>${par.chave}</code> → @${par.endereco} <span class="mudo">${esc(emails.get(par.endereco) || '')}</span></li>`)
                .join('');
            html += bloco(
                `<b>Cesto @ ${e}</b> · profundidade local ${c.profundidadeLocal} · ${c.quantidade}/${H.CAPACIDADE} pares · apontado por ${apontam.join(', ')}`,
                `<div class="bytes">${cel}</div>` + (pares ? `<ul class="pares">${pares}</ul>` : ''),
            );
        }
        elCestos.innerHTML = html;
    }

    return { setModo, renderArquivo, renderHash };
})();
