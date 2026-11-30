# CRUD de Usuários em bytes — TP4 AEDS III

Página web que mostra, byte a byte, as operações de inclusão, alteração, exclusão e busca de usuários em um arquivo, indexado por uma Tabela Hash Extensível. Projeto extensionista desenvolvido como quarto trabalho prático da disciplina de Algoritmos e Estruturas de Dados III — PUC Minas.

---

## Participantes

| Nome                       | GitHub      |
|----------------------------|-------------|
| Arthur De Pinho De Almeida | imartzz     |
| Rafael Cardoso Machado     | icm3333     |
| Pedro Henrique Debs Rabelo | —           |
| Artur Otoni Senna Luz      | ArturSenna  |

---

## Vídeo de demonstração

**[preencher com o link do vídeo]**

---

## Sobre o sistema

A página permite cadastrar, buscar, alterar e excluir **usuários**, a mesma entidade do TP1 (`idUsuario`, `nome`, `email`, `hashSenha`, `perguntaSecreta` e `hashRespostaSecreta`). Ao lado do formulário, ela mostra o conteúdo do arquivo de dados e do índice, um byte por célula, com uma cor para cada campo. Assim, quem usa a página vê exatamente quais bytes cada operação lê ou grava.

Os dados **não** são guardados como um vetor de objetos. O único armazenamento são três vetores de bytes, cada um representando um arquivo, gravados no navegador pela API **LocalStorage**:

| Chave no LocalStorage | Conteúdo |
|---|---|
| `aed3.tp4.usuarios.db` | Arquivo de dados com os registros dos usuários |
| `aed3.tp4.usuarios.hash.diretorio` | Diretório da Tabela Hash Extensível |
| `aed3.tp4.usuarios.hash.cestos` | Cestos da Tabela Hash Extensível |

Todas as conversões entre tipos e bytes (`int`, `short`, `byte` e `String`) usam a biblioteca `ByteStream.js`, que está na pasta `KutovaConversoes/`.

O sistema também segue as regras do TP1:

- o email é único: a inclusão e a alteração são bloqueadas se o email já existir;
- a senha não é guardada, só o hash SHA-256 dela;
- a resposta secreta também é guardada como hash SHA-256, depois de remover os acentos e passar para minúsculas;
- o `idUsuario` é gerado automaticamente e nunca muda, mesmo quando o email é alterado.

---

## Como executar

Não há instalação nem servidor. Basta abrir o arquivo `index.html` em um navegador atual (Chrome, Edge ou Firefox).

Para começar com dados, clique em **Carregar exemplos**. O botão **Apagar tudo** remove os três vetores do LocalStorage.

---

## Formato dos arquivos

### Arquivo de dados (`usuarios.db`)

```
[cabeçalho][registro][registro]...
```

| Parte | Tipo | Tamanho | Conteúdo |
|---|---|---|---|
| Cabeçalho | `int` | 4 bytes | Último `idUsuario` usado |
| Lápide | `byte` | 1 byte | `0` = válido, `1` = excluído |
| Tamanho | `short` | 2 bytes | Quantidade de bytes dos dados do registro |
| `idUsuario` | `int` | 4 bytes | Identificador sequencial |
| `nome` | `String` | 2 + N bytes | 2 bytes de comprimento e o texto em UTF-8 |
| `email` | `String` | 2 + N bytes | Idem |
| `hashSenha` | `String` | 2 + 64 bytes | SHA-256 da senha, em hexadecimal |
| `perguntaSecreta` | `String` | 2 + N bytes | Texto da pergunta |
| `hashRespostaSecreta` | `String` | 2 + 64 bytes | SHA-256 da resposta normalizada |

### Tabela Hash Extensível

| Vetor | Formato |
|---|---|
| Diretório | `[profundidade global p: int]` seguido de 2^p ponteiros (`int`) com o endereço de cada cesto |
| Cestos | Cestos de tamanho fixo (40 bytes), um após o outro: `[profundidade local: int][quantidade: int]` e 4 pares `[chave: int][endereço no arquivo: int]` |

A chave é o `hashCode` do email, calculado como o `String.hashCode()` do Java. A posição no diretório são os *p* bits menos significativos da chave. A tabela começa com profundidade global 1: dois ponteiros e dois cestos vazios.

---

## Estrutura do código

O projeto usa apenas HTML, CSS e JavaScript, sem frameworks. Cada arquivo `.js` define um módulo, e os módulos `Arquivo` e `HashExtensivel` contêm as classes que manipulam os bytes.

| Arquivo | Módulo / classe | Responsabilidade |
|---|---|---|
| `KutovaConversoes/ByteStream.js` | `ByteStream` | Conversão entre tipos e bytes |
| `js/util.js` | `Util` | Concatenação de vetores de bytes, SHA-256, normalização de texto e conversão para o LocalStorage |
| `js/arquivo.js` | classe `ArquivoDados` | Arquivo de dados: cabeçalho, lápide, inclusão, leitura, alteração e exclusão de registros |
| `js/hash.js` | classe `Hash` | Tabela Hash Extensível: busca, inserção, divisão de cestos, duplicação do diretório e remoção |
| `js/crud.js` | `Crud` | Junta o arquivo e o índice, valida os dados, garante o email único e grava no LocalStorage |
| `js/visual.js` | `Visual` | Desenha os vetores de bytes como grades coloridas, em hexadecimal ou decimal |
| `js/app.js` | — | Liga os formulários e botões às operações |
| `index.html` / `styles.css` | — | Estrutura e aparência da página |

---

## Telas do sistema

### Tela inicial

Formulário e busca à esquerda; arquivo de dados e Tabela Hash Extensível à direita. Cada campo tem uma cor, e a legenda fica no topo de cada painel. Ao passar o mouse sobre um byte, aparecem a posição dele, o campo e o valor.

![Tela inicial](docs/screenshots/01_tela_inicial.png)

---

### Inclusão

O novo registro é gravado no fim do arquivo, e o último id do cabeçalho é atualizado. Os bytes gravados na operação ficam com contorno amarelo. No índice, o par (chave, endereço) é inserido no cesto correspondente.

![Inclusão de usuário](docs/screenshots/02_inclusao.png)

---

### Busca por email

A busca passa pela Tabela Hash Extensível e lê o registro direto pelo endereço, sem percorrer o arquivo. O resultado mostra o id, o nome e o endereço do registro, e os bytes lidos ficam destacados.

![Busca por email](docs/screenshots/03_busca.png)

---

### Alteração

Os botões **Alterar** e **Excluir** ficam no título de cada registro. Na imagem, o nome ficou maior e os novos dados não cabiam no espaço do registro. Por isso o registro antigo foi marcado como excluído e o novo foi gravado no fim do arquivo, com o mesmo id.

![Alteração de usuário](docs/screenshots/04_alteracao.png)

---

### Email duplicado

A inclusão é bloqueada quando o email já existe, e a página mostra uma mensagem de erro.

![Email duplicado](docs/screenshots/05_email_duplicado.png)

---

### Exclusão

A exclusão é lógica: só o byte da lápide muda para `1`. O registro continua no arquivo, aparece riscado e o par correspondente é removido do cesto.

![Exclusão de usuário](docs/screenshots/06_exclusao.png)

---

### Tabela Hash Extensível

Depois de várias inclusões, o diretório cresceu para profundidade global 3 (8 ponteiros) e há 4 cestos. Cada caixa do diretório mostra os bits da posição e o cesto para onde aponta. As posições livres dos cestos aparecem em cinza.

![Tabela Hash Extensível](docs/screenshots/07_hash_extensivel.png)

---

### Modo decimal

O botão **HEX / DEC** alterna a exibição dos bytes entre hexadecimal sem sinal (`00` a `FF`) e decimal com sinal, como o `byte` do Java (`-128` a `127`).

![Modo decimal](docs/screenshots/08_modo_decimal.png)

---

## Operações especiais

### Exclusão lógica com lápide (`ArquivoDados.excluir`)

O registro não é apagado do vetor. O primeiro byte dele, a lápide, é gravado com `ByteStream.writeByte(1)`, e as leituras passam a ignorá-lo. O par do email é removido do cesto da Tabela Hash.

### Alteração no lugar ou no fim do arquivo (`ArquivoDados.atualizar`)

O indicador de tamanho guarda o espaço reservado para o registro.

- **Se os novos dados couberem**, eles são gravados no mesmo endereço, e a sobra é zerada (aparece em cinza como "sem uso").
- **Se não couberem**, o registro antigo é marcado como excluído e o novo é gravado no fim do arquivo. O endereço é então atualizado no índice (`Hash.alterarPar`).
- **Se o email mudar**, a chave antiga é removida da Tabela Hash e a nova é inserida.

### Tabela Hash Extensível (`Hash.inserir`, `Hash.dividirCesto`, `Hash.duplicarDiretorio`)

- **Cesto cheio, com profundidade local menor que a global:** o cesto é dividido. Os pares são separados pelo próximo bit da chave, um novo cesto é criado no fim do vetor de cestos e os ponteiros correspondentes do diretório passam a apontar para ele.
- **Cesto cheio, com profundidade local igual à global:** o diretório é duplicado antes da divisão. A posição `i + 2^p` recebe uma cópia do ponteiro `i`.

### Colisões de `hashCode` (`Crud.localizar`)

Emails diferentes podem ter a mesma chave. Por isso a busca no índice devolve todos os endereços com aquela chave, e o sistema lê cada registro para conferir o email.

### Operações atômicas (`Crud.operar` e `Crud.salvar`)

Se uma operação falhar no meio (por exemplo, ao trocar para um email que já existe), os vetores são recarregados do LocalStorage e nada é gravado. Se o LocalStorage ficar sem espaço durante a gravação, as chaves já gravadas voltam ao valor antigo, para que o arquivo de dados e o índice nunca fiquem em versões diferentes.

### Normalização da resposta secreta (`Util.normalizar`)

Antes do SHA-256, a resposta perde os acentos e passa para minúsculas. Assim, "Belo Horizonte" e "belo horizonte" geram o mesmo hash.

---

## Avaliação com usuários

A avaliação de utilidade e usabilidade foi feita com **[preencher]** alunos que cursam ou já cursaram AEDs III.

### Roteiro de teste

1. Clique em **Carregar exemplos** e observe os registros criados no arquivo e os pares nos cestos da Tabela Hash.
2. Cadastre um usuário com nome **Usuário Teste**, email `teste@email.com`, senha `teste123`, pergunta secreta "Qual a sua cor preferida?" e resposta "Azul". Localize o novo registro no fim do arquivo.
3. Busque o email `teste@email.com` e confira o id e o endereço do registro.
4. Tente cadastrar outro usuário com o mesmo email `teste@email.com` e observe a mensagem exibida.
5. Altere o nome do usuário para **Usuário Teste com Nome Alterado**. Observe o que acontece com o registro antigo e onde fica o novo.
6. Exclua o usuário e observe o byte da lápide.
7. Use o botão **HEX / DEC** para alternar a forma de exibir os bytes.

### Afirmativas

Cada afirmativa foi respondida na escala Likert:
1️⃣ Discordo totalmente 2️⃣ Discordo 3️⃣ Neutro 4️⃣ Concordo 5️⃣ Concordo totalmente

**Utilidade**

1. A visualização me ajudou a entender como os campos de um registro ficam organizados em bytes.
2. Ficou claro para mim como a exclusão lógica (lápide) funciona.
3. Ficou claro para mim por que um registro alterado às vezes muda de lugar no arquivo.
4. A visualização me ajudou a entender como a Tabela Hash Extensível localiza um registro pelo email.

**Usabilidade**

5. As funções principais (incluir, buscar, alterar e excluir) são fáceis de encontrar e usar.
6. As cores e a legenda permitem identificar facilmente os registros e seus campos.
7. As mensagens exibidas pelo sistema (de sucesso ou erro) são claras e úteis.
8. A aplicação é intuitiva, mesmo para quem a usa pela primeira vez.

### Resultados

| Item | Afirmação resumida | Média das respostas |
|---|---|---|
| 1 | Organização dos campos em bytes | **[preencher]** |
| 2 | Compreensão da exclusão lógica | **[preencher]** |
| 3 | Compreensão da alteração no arquivo | **[preencher]** |
| 4 | Compreensão da Tabela Hash Extensível | **[preencher]** |
| 5 | Facilidade de uso das funções | **[preencher]** |
| 6 | Clareza das cores e da legenda | **[preencher]** |
| 7 | Clareza das mensagens | **[preencher]** |
| 8 | Intuitividade | **[preencher]** |

**[preencher com o comentário sobre os resultados]**

---

## Checklist do enunciado

**1. A página web com a visualização interativa do CRUD de produtos foi criada?**
> **Sim.** A página faz inclusão, alteração, exclusão e busca de usuários e mostra o arquivo de dados e o índice byte a byte.

**2. Há um vídeo de até 5 minutos demonstrando o uso da visualização?**
> **Sim.**

**3. O trabalho foi criado apenas com HTML, CSS e JS?**
> **Sim.** Não há frameworks nem bibliotecas externas além da `ByteStream.js`, que também é JavaScript. A página abre direto no navegador, sem servidor.

**4. O relatório do trabalho foi entregue no APC?**
> **[preencher]**

**5. O trabalho está completo e funcionando sem erros de execução?**
> **Sim.** Foram testadas a inclusão, a busca, a alteração no lugar e com mudança de endereço, a troca de email, o bloqueio de email duplicado, a exclusão, a divisão de cestos com duplicação do diretório, a persistência ao recarregar a página e a alternância HEX/DEC. Não foram observados erros de execução.

**6. O trabalho é original e não a cópia de um trabalho de outro grupo?**
> **Sim.** Não foi realizada cópia de trabalho de outro grupo.
