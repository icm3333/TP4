// arquivo.js - arquivo de dados de usuarios, guardado como vetor de bytes
//
// arquivo:  [cabecalho: int = ultimo id usado] [registro] [registro] ...
// registro: [lapide: byte (0 = valido, 1 = excluido)] [tamanho dos dados: short] [dados]
// dados:    idUsuario (int), nome, email, hashSenha, perguntaSecreta, hashRespostaSecreta (String)
//
// a exclusao e logica (marca a lapide). na alteracao, se os novos dados couberem no espaco
// do registro, sao gravados no lugar; senao, o registro antigo e excluido e o novo vai para o fim.

const Arquivo = (() => {
    'use strict';

    const TAM_CABECALHO = 4;
    const TAM_PREFIXO = 3; // lapide (1) + tamanho (2)
    const VALIDO = 0;
    const EXCLUIDO = 1;
    const CAMPOS_TEXTO = ['nome', 'email', 'hashSenha', 'perguntaSecreta', 'hashRespostaSecreta'];

    function serializar(u) {
        return Util.concatBytes(ByteStream.writeInt(u.idUsuario), ...CAMPOS_TEXTO.map(c => ByteStream.writeString(u[c])));
    }

    // le os dados de um usuario a partir de p, guardando onde comeca e termina cada campo
    function desserializar(bytes, p) {
        const usuario = { idUsuario: ByteStream.readInt(bytes, p) };
        const campos = [{ nome: 'idUsuario', inicio: p, fim: p + 4 }];
        p += 4;
        for (const c of CAMPOS_TEXTO) {
            const fim = p + 2 + ByteStream.readShort(bytes, p); // 2 bytes de comprimento + texto
            usuario[c] = ByteStream.readString(bytes, p);
            campos.push({ nome: c, inicio: p, fim, texto: true });
            p = fim;
        }
        return { usuario, campos, fimDados: p };
    }

    class ArquivoDados {
        constructor(bytes, registrar) {
            this.bytes = bytes && bytes.length >= TAM_CABECALHO ? bytes : ByteStream.writeInt(0);
            this.registrar = registrar;
            this.tocados = []; // intervalos [inicio, fim) usados na ultima operacao
        }

        ultimoId() {
            return ByteStream.readInt(this.bytes, 0);
        }

        tamanho(endereco) {
            return ByteStream.readShort(this.bytes, endereco + 1);
        }

        inserir(dados) {
            const id = this.ultimoId() + 1;
            this.bytes.set(ByteStream.writeInt(id), 0);
            this.tocados.push([0, TAM_CABECALHO]);
            this.registrar(`Arquivo: cabeçalho atualizado, último ID = ${id}.`);
            const usuario = { ...dados, idUsuario: id };
            return { usuario, endereco: this.anexar(serializar(usuario)) };
        }

        // grava um registro novo no fim do arquivo
        anexar(dados) {
            const endereco = this.bytes.length;
            const registro = Util.concatBytes(ByteStream.writeByte(VALIDO), ByteStream.writeShort(dados.length), dados);
            this.bytes = Util.concatBytes(this.bytes, registro);
            this.tocados.push([endereco, this.bytes.length]);
            this.registrar(`Arquivo: registro de ${registro.length} bytes (lápide 1 + tamanho 2 + dados ${dados.length}) gravado no fim, endereço ${endereco}.`);
            return endereco;
        }

        ler(endereco) {
            const tamanho = this.tamanho(endereco);
            return {
                endereco,
                tamanho,
                excluido: this.bytes[endereco] !== VALIDO,
                fimRegistro: endereco + TAM_PREFIXO + tamanho,
                ...desserializar(this.bytes, endereco + TAM_PREFIXO),
            };
        }

        marcarLeitura(endereco) {
            this.tocados.push([endereco, endereco + TAM_PREFIXO + this.tamanho(endereco)]);
        }

        excluir(endereco) {
            this.bytes[endereco] = EXCLUIDO;
            this.tocados.push([endereco, endereco + 1]);
            this.registrar(`Arquivo: lápide do registro ${endereco} marcada como excluída.`);
        }

        // retorna o endereco final do registro e se ele mudou de lugar
        atualizar(endereco, usuario) {
            const dados = serializar(usuario);
            const tamanho = this.tamanho(endereco);
            if (dados.length > tamanho) {
                this.registrar(`Arquivo: os novos dados (${dados.length} bytes) não cabem no registro (${tamanho} bytes).`);
                this.excluir(endereco);
                return { endereco: this.anexar(dados), moveu: true };
            }
            const inicio = endereco + TAM_PREFIXO;
            this.bytes.set(dados, inicio);
            this.bytes.fill(0, inicio + dados.length, inicio + tamanho); // zera a sobra
            this.tocados.push([inicio, inicio + tamanho]);
            this.registrar(`Arquivo: os novos dados (${dados.length} bytes) cabem no registro (${tamanho} bytes) e foram gravados no mesmo endereço ${endereco}.`);
            return { endereco, moveu: false };
        }

        // percorre todos os registros (validos e excluidos) pulando pelo tamanho
        registros() {
            const lista = [];
            for (let p = TAM_CABECALHO; p < this.bytes.length; p += TAM_PREFIXO + this.tamanho(p)) {
                lista.push(this.ler(p));
            }
            return lista;
        }
    }

    return { ArquivoDados, TAM_CABECALHO, TAM_PREFIXO };
})();

if (typeof module !== 'undefined') module.exports = Arquivo;
