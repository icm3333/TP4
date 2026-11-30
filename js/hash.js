// hash.js - tabela hash extensivel (indice indireto email -> endereco), em vetores de bytes
//
// diretorio: [profundidade global p: int] [2^p ponteiros: int, endereco de cada cesto]
// cestos:    cestos de tamanho fixo, um apos o outro:
//            [profundidade local: int] [quantidade: int] CAPACIDADE x [chave: int] [endereco: int]
//
// a chave e o hashCode do email (igual ao String.hashCode() do Java) e a posicao no
// diretorio sao os p bits menos significativos da chave. como emails diferentes podem
// ter a mesma chave, a busca devolve enderecos candidatos e quem chama confere o email.

const HashExtensivel = (() => {
    'use strict';

    const CAPACIDADE = 4;
    const TAM_PAR = 8;
    const TAM_CABECALHO_CESTO = 8;
    const TAM_CESTO = TAM_CABECALHO_CESTO + CAPACIDADE * TAM_PAR;
    const PROFUNDIDADE_MAXIMA = 10;

    function hashCode(texto) {
        let h = 0;
        for (let i = 0; i < texto.length; i++) h = (Math.imul(31, h) + texto.charCodeAt(i)) | 0;
        return h;
    }

    function binario(n, bits) {
        return n.toString(2).padStart(bits, '0');
    }

    class Hash {
        constructor(diretorio, cestos, registrar) {
            this.registrar = registrar;
            this.tocadosDir = [];
            this.tocadosCestos = [];
            if (diretorio && cestos) {
                this.diretorio = diretorio;
                this.cestos = cestos;
            } else {
                // comeca com p = 1: dois ponteiros e dois cestos vazios
                this.diretorio = Util.concatBytes(ByteStream.writeInt(1), ByteStream.writeInt(0), ByteStream.writeInt(TAM_CESTO));
                this.cestos = new Int8Array(2 * TAM_CESTO);
                this.gravarCesto(0, 1, []);
                this.gravarCesto(TAM_CESTO, 1, []);
            }
        }

        profundidade() {
            return ByteStream.readInt(this.diretorio, 0);
        }

        ponteiro(i) {
            return ByteStream.readInt(this.diretorio, 4 + 4 * i);
        }

        setPonteiro(i, enderecoCesto) {
            this.diretorio.set(ByteStream.writeInt(enderecoCesto), 4 + 4 * i);
            this.tocadosDir.push([4 + 4 * i, 8 + 4 * i]);
        }

        lerCesto(endereco) {
            const quantidade = ByteStream.readInt(this.cestos, endereco + 4);
            const pares = [];
            for (let k = 0; k < quantidade; k++) {
                const o = endereco + TAM_CABECALHO_CESTO + k * TAM_PAR;
                pares.push({ chave: ByteStream.readInt(this.cestos, o), endereco: ByteStream.readInt(this.cestos, o + 4) });
            }
            return { endereco, profundidadeLocal: ByteStream.readInt(this.cestos, endereco), quantidade, pares };
        }

        // regrava o cesto inteiro; as posicoes livres ficam zeradas
        gravarCesto(endereco, profundidadeLocal, pares) {
            const c = new Int8Array(TAM_CESTO);
            c.set(ByteStream.writeInt(profundidadeLocal), 0);
            c.set(ByteStream.writeInt(pares.length), 4);
            pares.forEach((par, k) => {
                c.set(ByteStream.writeInt(par.chave), TAM_CABECALHO_CESTO + k * TAM_PAR);
                c.set(ByteStream.writeInt(par.endereco), TAM_CABECALHO_CESTO + k * TAM_PAR + 4);
            });
            this.cestos.set(c, endereco);
            this.tocadosCestos.push([endereco, endereco + TAM_CESTO]);
        }

        // acha o cesto do email e descreve o caminho nos passos
        localizar(email) {
            const chave = hashCode(email);
            const p = this.profundidade();
            const i = chave & ((1 << p) - 1);
            const cesto = this.lerCesto(this.ponteiro(i));
            this.registrar(`Hash: hashCode("${email}") = ${chave}; os ${p} bit(s) finais são ${binario(i, p)} → posição ${i} do diretório → cesto ${cesto.endereco}.`);
            return { chave, p, i, cesto };
        }

        buscar(email) {
            const { chave, i, cesto } = this.localizar(email);
            this.tocadosDir.push([4 + 4 * i, 8 + 4 * i]);
            this.tocadosCestos.push([cesto.endereco, cesto.endereco + TAM_CESTO]);
            const candidatos = cesto.pares.filter(par => par.chave === chave).map(par => par.endereco);
            this.registrar(candidatos.length
                ? `Hash: chave ${chave} encontrada no cesto → endereço(s) ${candidatos.join(', ')} no arquivo.`
                : `Hash: nenhum par com a chave ${chave} no cesto.`);
            return candidatos;
        }

        inserir(email, enderecoRegistro) {
            for (;;) {
                const { chave, p, cesto } = this.localizar(email);
                if (cesto.quantidade < CAPACIDADE) {
                    cesto.pares.push({ chave, endereco: enderecoRegistro });
                    this.gravarCesto(cesto.endereco, cesto.profundidadeLocal, cesto.pares);
                    this.registrar(`Hash: par (${chave}, ${enderecoRegistro}) gravado no cesto ${cesto.endereco} (${cesto.pares.length}/${CAPACIDADE}).`);
                    return;
                }
                this.registrar(`Hash: o cesto ${cesto.endereco} está cheio e precisa ser dividido.`);
                if (cesto.profundidadeLocal === p) this.duplicarDiretorio();
                this.dividirCesto(cesto);
            }
        }

        // cada posicao i + 2^p recebe uma copia do ponteiro i
        duplicarDiretorio() {
            const p = this.profundidade();
            if (p >= PROFUNDIDADE_MAXIMA) throw new Error(`A Tabela Hash atingiu a profundidade máxima (${PROFUNDIDADE_MAXIMA}).`);
            const ponteiros = this.diretorio.subarray(4);
            this.diretorio = Util.concatBytes(ByteStream.writeInt(p + 1), ponteiros, ponteiros);
            this.tocadosDir.push([0, this.diretorio.length]);
            this.registrar(`Hash: profundidade local = global, então o diretório foi duplicado (p = ${p + 1}, ${2 ** (p + 1)} ponteiros).`);
        }

        // separa os pares pelo bit de posicao "profundidade local" da chave
        dividirCesto(cesto) {
            const pl = cesto.profundidadeLocal;
            const bit = 1 << pl;
            const novo = this.cestos.length;
            this.cestos = Util.concatBytes(this.cestos, new Int8Array(TAM_CESTO));
            const ficam = cesto.pares.filter(par => (par.chave & bit) === 0);
            const vao = cesto.pares.filter(par => (par.chave & bit) !== 0);
            this.gravarCesto(cesto.endereco, pl + 1, ficam);
            this.gravarCesto(novo, pl + 1, vao);

            const p = this.profundidade();
            const mudaram = [];
            for (let j = 0; j < 2 ** p; j++) {
                if (this.ponteiro(j) === cesto.endereco && (j & bit) !== 0) {
                    this.setPonteiro(j, novo);
                    mudaram.push(binario(j, p));
                }
            }
            this.registrar(`Hash: cesto ${cesto.endereco} dividido pelo bit ${pl} (profundidade local ${pl + 1}): ${ficam.length} par(es) ficaram e ${vao.length} foram para o novo cesto ${novo}; posições ${mudaram.join(', ')} apontam para ele.`);
        }

        // troca (ou remove, se novoEndereco for null) o par do email que aponta para enderecoRegistro
        alterarPar(email, enderecoRegistro, novoEndereco) {
            const { chave, cesto } = this.localizar(email);
            const k = cesto.pares.findIndex(par => par.chave === chave && par.endereco === enderecoRegistro);
            if (k < 0) throw new Error('Índice inconsistente: par não encontrado na Tabela Hash.');
            if (novoEndereco === null) {
                cesto.pares.splice(k, 1);
                this.registrar(`Hash: par (${chave}, ${enderecoRegistro}) removido do cesto ${cesto.endereco}.`);
            } else {
                cesto.pares[k].endereco = novoEndereco;
                this.registrar(`Hash: endereço do par com chave ${chave} trocado de ${enderecoRegistro} para ${novoEndereco}.`);
            }
            this.gravarCesto(cesto.endereco, cesto.profundidadeLocal, cesto.pares);
        }

        remover(email, enderecoRegistro) {
            this.alterarPar(email, enderecoRegistro, null);
        }

        mapear() {
            const p = this.profundidade();
            const ponteiros = Array.from({ length: 2 ** p }, (_, i) => this.ponteiro(i));
            const cestos = [];
            for (let e = 0; e < this.cestos.length; e += TAM_CESTO) cestos.push(this.lerCesto(e));
            return { profundidade: p, ponteiros, cestos };
        }
    }

    return { Hash, hashCode, binario, CAPACIDADE, TAM_PAR, TAM_CABECALHO_CESTO };
})();

if (typeof module !== 'undefined') module.exports = HashExtensivel;
